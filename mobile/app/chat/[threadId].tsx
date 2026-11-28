import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Send, ShieldAlert } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeImage } from '../../src/components/SafeImage';
import { AFFIN_THEME } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import {
  requestChatSupervisionInFirestore,
  sendTradeChatMessageInFirestore,
  subscribeToTradeChatMessages,
  subscribeToTradeChatThread,
} from '../../src/services/firestore';
import type { TradeChatMessage, TradeChatThread } from '../../src/types';
import { canStartShopChat } from '../../src/utils/shopDirectory';

export default function BuyerSellerChatScreen() {
  const router = useRouter();
  const { threadId, shopId } = useLocalSearchParams<{
    threadId: string;
    shopId?: string;
  }>();
  const { t, shopsById, firebaseUser, userProfile } = useApp();

  const [thread, setThread] = useState<TradeChatThread | null>(null);
  const [messages, setMessages] = useState<TradeChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList<TradeChatMessage>>(null);

  const resolvedShopId = thread?.shopId || shopId || '';
  const shop = resolvedShopId ? shopsById[resolvedShopId] : undefined;

  useEffect(() => {
    if (!threadId) return;
    setLoading(true);
    const unsubThread = subscribeToTradeChatThread(threadId, (nextThread) => {
      setThread(nextThread);
      setLoading(false);
    });
    const unsubMessages = subscribeToTradeChatMessages(threadId, (nextMsgs) => {
      setMessages(nextMsgs);
    });
    return () => {
      unsubThread();
      unsubMessages();
    };
  }, [threadId]);

  const currentUid = firebaseUser?.uid ?? '';
  const senderRole: 'buyer' | 'seller' | 'admin' = useMemo(() => {
    if (userProfile?.role === 'admin') return 'admin';
    if (thread && thread.sellerUid === currentUid) return 'seller';
    if (shop && shop.ownerUid === currentUid) return 'seller';
    return 'buyer';
  }, [userProfile?.role, thread, shop, currentUid]);

  // Block self-chat on new shop threads
  const selfChatCheck = useMemo(() => {
    if (thread && thread.buyerUid === thread.sellerUid) {
      return { allowed: false, reason: t('shopOwnProfileChatBlocked') };
    }
    if (!thread && shop) {
      return canStartShopChat({
        currentUid,
        isSuspended: userProfile?.accountStatus === 'suspended',
        shop,
      });
    }
    if (!currentUid) {
      return { allowed: false, reason: t('signInRequiredChat') };
    }
    return { allowed: true };
  }, [thread, shop, currentUid, userProfile?.accountStatus, t]);

  const buildBaseThread = (): TradeChatThread | null => {
    if (thread) return thread;
    if (!shop || !currentUid || !threadId) return null;
    const now = new Date().toISOString();
    return {
      threadId,
      threadType: 'shop',
      shopId: shop.shopId,
      shopName: shop.name,
      buyerUid: currentUid,
      buyerName: userProfile?.displayName || firebaseUser?.displayName || 'Customer',
      sellerUid: shop.ownerUid,
      sellerName: shop.name,
      lastMessage: '',
      lastSenderUid: currentUid,
      lastSenderRole: 'buyer',
      lastMessageAt: now,
      supervisionStatus: 'none',
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    if (!selfChatCheck.allowed) {
      Alert.alert(t('chatWithOwnerBtn'), selfChatCheck.reason || t('shopOwnProfileChatBlocked'));
      return;
    }

    const baseThread = buildBaseThread();
    if (!baseThread) {
      Alert.alert('Chat Unavailable', 'Unable to resolve the shop conversation.');
      return;
    }

    setSending(true);
    try {
      const now = new Date().toISOString();
      const message: TradeChatMessage = {
        messageId: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        threadId: baseThread.threadId,
        buyerUid: baseThread.buyerUid,
        sellerUid: baseThread.sellerUid,
        senderUid: currentUid,
        senderName:
          userProfile?.displayName ||
          firebaseUser?.displayName ||
          (senderRole === 'seller' ? baseThread.sellerName : 'Customer'),
        senderRole,
        messageType: 'text',
        body,
        createdAt: now,
      };

      const recipientUid =
        currentUid === baseThread.buyerUid ? baseThread.sellerUid : baseThread.buyerUid;

      await sendTradeChatMessageInFirestore({
        baseThread,
        message,
        notification: {
          notificationId: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userUid: recipientUid,
          title: `New message · ${baseThread.shopName}`,
          message: body.slice(0, 140),
          type: 'system',
          shopId: baseThread.shopId,
          isRead: false,
          createdAt: now,
        },
      });
      setDraft('');
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (error) {
      Alert.alert(
        'Message Not Sent',
        error instanceof Error ? error.message : 'Unable to send message right now.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleRequestSupervision = async () => {
    const baseThread = buildBaseThread();
    if (!baseThread || !currentUid || senderRole === 'admin') return;
    if (baseThread.supervisionStatus === 'requested' || baseThread.supervisionStatus === 'active') {
      Alert.alert(t('supervisionActiveBadge'), 'Admin mediation is already active for this chat.');
      return;
    }
    Alert.alert(
      t('requestSupervisionBtn'),
      'Notify an Affin Connect marketplace moderator to supervise this conversation?',
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: 'Request Mediation',
          onPress: async () => {
            try {
              const now = new Date().toISOString();
              await requestChatSupervisionInFirestore({
                baseThread,
                requesterUid: currentUid,
                requesterRole: senderRole,
                reason: 'Requested marketplace assistance from mobile app.',
                systemMessage: {
                  messageId: `msg-${Date.now()}-sup`,
                  threadId: baseThread.threadId,
                  buyerUid: baseThread.buyerUid,
                  sellerUid: baseThread.sellerUid,
                  senderUid: currentUid,
                  senderName:
                    userProfile?.displayName || firebaseUser?.displayName || 'Participant',
                  senderRole: 'system',
                  messageType: 'supervision_request',
                  body: 'Admin supervision requested for this conversation.',
                  createdAt: now,
                },
              });
              Alert.alert('Mediation Requested', 'An Affin Connect admin has been notified.');
            } catch (err) {
              Alert.alert(
                'Unable to Escalate',
                err instanceof Error ? err.message : 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const headerShopName = thread?.shopName || shop?.name || 'Shop Chat';

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-affin-canvas"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
    >
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-lg overflow-hidden bg-affin-mintTint mr-2.5 border border-affin-border">
                <SafeImage
                  uri={shop?.logoUrl}
                  fallbackLabel={headerShopName}
                  className="w-8 h-8"
                />
              </View>
              <View>
                <Text numberOfLines={1} className="text-sm font-bold text-affin-ink">
                  {headerShopName}
                </Text>
                <Text className="text-[11px] text-affin-muted">
                  {thread?.supervisionStatus === 'active' ||
                  thread?.supervisionStatus === 'requested'
                    ? t('supervisionActiveBadge')
                    : 'Direct Firestore Chat'}
                </Text>
              </View>
            </View>
          ),
          headerRight: () => (
            <Pressable
              onPress={handleRequestSupervision}
              className="w-10 h-10 items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel={t('requestSupervisionBtn')}
            >
              <ShieldAlert size={19} color={AFFIN_THEME.honey} />
            </Pressable>
          ),
        }}
      />

      {!firebaseUser ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-base font-bold text-affin-ink text-center">
            {t('signInRequiredChat')}
          </Text>
          <Pressable
            onPress={() => router.push('/auth')}
            className="mt-4 min-h-[48px] px-6 rounded-xl bg-affin-teal items-center justify-center"
          >
            <Text className="text-sm font-semibold text-white">
              {t('signInOrRegister')}
            </Text>
          </Pressable>
        </View>
      ) : !selfChatCheck.allowed ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-base font-bold text-affin-ink text-center">
            {selfChatCheck.reason || t('shopOwnProfileChatBlocked')}
          </Text>
          <Pressable
            onPress={() => router.back()}
            className="mt-4 min-h-[44px] px-5 rounded-xl bg-affin-teal items-center justify-center"
          >
            <Text className="text-xs font-semibold text-white">Go Back</Text>
          </Pressable>
        </View>
      ) : loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={AFFIN_THEME.teal} />
        </View>
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.messageId}
            contentContainerStyle={{ padding: 16, paddingBottom: 20, flexGrow: 1 }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center py-12 px-6">
                <Text className="text-sm text-affin-muted text-center leading-5">
                  {t('chatEmptyMessages')}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMine = item.senderUid === currentUid;
              const isSystem =
                item.senderRole === 'system' || item.messageType !== 'text';

              if (isSystem) {
                return (
                  <View className="my-2 px-3 py-2 rounded-xl bg-affin-honeyTint border border-affin-border self-center">
                    <Text className="text-xs font-semibold text-affin-ink text-center">
                      {item.body}
                    </Text>
                  </View>
                );
              }

              return (
                <View
                  className={`mb-2.5 max-w-[82%] ${
                    isMine ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <Text className="text-[11px] text-affin-muted mb-1 px-1">
                    {item.senderName}
                  </Text>
                  <View
                    className={`rounded-2xl px-3.5 py-2.5 ${
                      isMine
                        ? 'bg-affin-teal rounded-br-sm'
                        : 'bg-affin-surface border border-affin-border rounded-bl-sm'
                    }`}
                  >
                    <Text
                      className={`text-sm leading-5 ${
                        isMine ? 'text-white' : 'text-affin-ink'
                      }`}
                    >
                      {item.body}
                    </Text>
                  </View>
                </View>
              );
            }}
          />

          {/* Composer */}
          <View className="bg-affin-surface border-t border-affin-border px-3 py-2.5 flex-row items-end gap-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('chatInputPlaceholder')}
              placeholderTextColor={AFFIN_THEME.muted}
              multiline
              maxLength={1000}
              className="flex-1 min-h-[44px] max-h-28 rounded-xl bg-affin-canvas border border-affin-border px-3.5 py-2.5 text-sm text-affin-ink"
            />
            <Pressable
              onPress={handleSend}
              disabled={!draft.trim() || sending}
              className={`w-12 h-12 rounded-xl items-center justify-center ${
                draft.trim() && !sending ? 'bg-affin-teal' : 'bg-affin-border'
              }`}
              accessibilityRole="button"
              accessibilityLabel={t('chatSendBtn')}
            >
              {sending ? (
                <ActivityIndicator size="small" color={AFFIN_THEME.white} />
              ) : (
                <Send size={18} color={AFFIN_THEME.white} />
              )}
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}
