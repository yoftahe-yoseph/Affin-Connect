import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { SEED_PRODUCTS, SEED_SHOPS } from '../data/seedData';
import type {
  NotificationItem,
  Order,
  Product,
  Shop,
  TradeChatMessage,
  TradeChatThread,
  UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export function subscribeToShops(onUpdate: (shops: Shop[]) => void): Unsubscribe {
  if (!db) {
    onUpdate(SEED_SHOPS);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'shops'),
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(SEED_SHOPS);
      } else {
        const list = snapshot.docs.map((d) => ({
          ...(d.data() as Shop),
          shopId: (d.data() as Shop).shopId || d.id,
        }));
        onUpdate(list);
      }
    },
    (error) => {
      console.warn('Shops listener fallback to seed shops:', error.message);
      onUpdate(SEED_SHOPS);
    }
  );
}

export function subscribeToProducts(onUpdate: (products: Product[]) => void): Unsubscribe {
  if (!db) {
    onUpdate(SEED_PRODUCTS);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(SEED_PRODUCTS);
      } else {
        const list = snapshot.docs.map((d) => ({
          ...(d.data() as Product),
          productId: (d.data() as Product).productId || d.id,
        }));
        onUpdate(list);
      }
    },
    (error) => {
      console.warn('Products listener fallback to seed products:', error.message);
      onUpdate(SEED_PRODUCTS);
    }
  );
}

export async function getUserProfileFromFirestore(uid: string): Promise<UserProfile | null> {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function saveUserProfileInFirestore(profile: UserProfile): Promise<void> {
  if (!db) return;
  try {
    const clean: UserProfile = {
      ...profile,
      displayName: profile.displayName.trim().slice(0, 100) || 'Affin Connect Member',
      email: profile.email.trim().toLowerCase(),
      ...(profile.phoneNumber ? { phoneNumber: profile.phoneNumber.trim().slice(0, 30) } : {}),
      ...(profile.neighborhood ? { neighborhood: profile.neighborhood.trim().slice(0, 100) } : {}),
    };
    await setDoc(doc(db, 'users', clean.uid), clean, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}`);
  }
}

export async function saveOrderInFirestore(order: Order): Promise<void> {
  if (!db) return;
  try {
    await setDoc(doc(db, 'orders', order.orderId), order);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${order.orderId}`);
  }
}

export function subscribeToShopOrders(
  shopId: string,
  onUpdate: (orders: Order[]) => void
): Unsubscribe {
  if (!db) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, 'orders'), where('shopId', '==', shopId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => d.data() as Order)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onUpdate(list);
    },
    (error) => {
      console.warn('Shop orders listener notice:', error.message);
      onUpdate([]);
    }
  );
}

// ---------------------------------------------------------------------------
// Real-time Buyer-Seller Trade Chats (`trade_chats` collection)
// ---------------------------------------------------------------------------

function sanitizeChatThreadForWrite(thread: TradeChatThread): TradeChatThread {
  return {
    threadId: thread.threadId.trim().slice(0, 128),
    threadType: thread.threadType,
    ...(thread.orderId ? { orderId: thread.orderId.trim().slice(0, 128) } : {}),
    ...(thread.orderCode ? { orderCode: thread.orderCode.trim().slice(0, 24) } : {}),
    ...(typeof thread.orderTotalEtb === 'number' && Number.isFinite(thread.orderTotalEtb)
      ? { orderTotalEtb: Math.max(0, thread.orderTotalEtb) }
      : {}),
    ...(thread.orderStatusSnapshot ? { orderStatusSnapshot: thread.orderStatusSnapshot } : {}),
    shopId: thread.shopId.trim().slice(0, 128),
    shopName: (thread.shopName.trim() || 'Hawassa Shop').slice(0, 120),
    buyerUid: thread.buyerUid.trim().slice(0, 128),
    buyerName: (thread.buyerName.trim() || 'Customer').slice(0, 100),
    sellerUid: thread.sellerUid.trim().slice(0, 128),
    sellerName: (thread.sellerName.trim() || 'Seller').slice(0, 100),
    lastMessage: (thread.lastMessage ?? '').trim().slice(0, 1000),
    lastSenderUid: thread.lastSenderUid.trim().slice(0, 128),
    lastSenderRole: thread.lastSenderRole,
    lastMessageAt: thread.lastMessageAt,
    supervisionStatus: thread.supervisionStatus,
    ...(thread.supervisionRequestedByUid
      ? { supervisionRequestedByUid: thread.supervisionRequestedByUid.trim().slice(0, 128) }
      : {}),
    ...(thread.supervisionRequestedByRole
      ? { supervisionRequestedByRole: thread.supervisionRequestedByRole }
      : {}),
    ...(thread.supervisionReason?.trim()
      ? { supervisionReason: thread.supervisionReason.trim().slice(0, 300) }
      : {}),
    ...(thread.supervisionRequestedAt
      ? { supervisionRequestedAt: thread.supervisionRequestedAt }
      : {}),
    createdAt: thread.createdAt,
    updatedAt: thread.updatedAt,
  };
}

function sanitizeChatMessageForWrite(message: TradeChatMessage): TradeChatMessage {
  return {
    messageId: message.messageId.trim().slice(0, 128),
    threadId: message.threadId.trim().slice(0, 128),
    buyerUid: message.buyerUid.trim().slice(0, 128),
    sellerUid: message.sellerUid.trim().slice(0, 128),
    senderUid: message.senderUid.trim().slice(0, 128),
    senderName: (message.senderName.trim() || 'Participant').slice(0, 100),
    senderRole: message.senderRole,
    messageType: message.messageType,
    body: message.body.trim().slice(0, 1000),
    createdAt: message.createdAt,
  };
}

export function subscribeToUserTradeChats(
  uid: string,
  onUpdate: (threads: TradeChatThread[]) => void
): Unsubscribe {
  if (!db || !uid) {
    onUpdate([]);
    return () => {};
  }

  let buyerThreads: TradeChatThread[] = [];
  let sellerThreads: TradeChatThread[] = [];

  const emitMerged = () => {
    const byId = new Map<string, TradeChatThread>();
    for (const t of [...buyerThreads, ...sellerThreads]) {
      byId.set(t.threadId, t);
    }
    const sorted = Array.from(byId.values()).sort(
      (a, b) =>
        new Date(b.lastMessageAt || b.updatedAt || 0).getTime() -
        new Date(a.lastMessageAt || a.updatedAt || 0).getTime()
    );
    onUpdate(sorted);
  };

  const unsubBuyer = onSnapshot(
    query(collection(db, 'trade_chats'), where('buyerUid', '==', uid)),
    (snap) => {
      buyerThreads = snap.docs.map((d) => d.data() as TradeChatThread);
      emitMerged();
    },
    (error) => {
      console.warn('Buyer chat threads notice:', error.message);
    }
  );

  const unsubSeller = onSnapshot(
    query(collection(db, 'trade_chats'), where('sellerUid', '==', uid)),
    (snap) => {
      sellerThreads = snap.docs.map((d) => d.data() as TradeChatThread);
      emitMerged();
    },
    (error) => {
      console.warn('Seller chat threads notice:', error.message);
    }
  );

  return () => {
    unsubBuyer();
    unsubSeller();
  };
}

export function subscribeToTradeChatThread(
  threadId: string,
  onUpdate: (thread: TradeChatThread | null) => void
): Unsubscribe {
  if (!db || !threadId) {
    onUpdate(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'trade_chats', threadId),
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as TradeChatThread) : null);
    },
    (error) => {
      console.warn(`Trade chat thread listener notice (${threadId}):`, error.message);
      onUpdate(null);
    }
  );
}

export function subscribeToTradeChatMessages(
  threadId: string,
  onUpdate: (messages: TradeChatMessage[]) => void
): Unsubscribe {
  if (!db || !threadId) {
    onUpdate([]);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'trade_chats', threadId, 'messages'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as TradeChatMessage)
        .sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      onUpdate(list);
    },
    (error) => {
      console.warn(`Chat messages listener notice (${threadId}):`, error.message);
      onUpdate([]);
    }
  );
}

export async function sendTradeChatMessageInFirestore(params: {
  baseThread: TradeChatThread;
  message: TradeChatMessage;
  notification?: NotificationItem;
}): Promise<void> {
  if (!db) {
    throw new Error('Firebase is not configured. Add EXPO_PUBLIC_FIREBASE_* values to .env.');
  }
  if (params.baseThread.buyerUid === params.baseThread.sellerUid) {
    throw new Error('You cannot start a customer chat with your own shop.');
  }

  try {
    const threadRef = doc(db, 'trade_chats', params.baseThread.threadId);
    const msgRef = doc(
      db,
      'trade_chats',
      params.baseThread.threadId,
      'messages',
      params.message.messageId
    );
    const existing = await getDoc(threadRef);
    const sanitizedMsg = sanitizeChatMessageForWrite(params.message);
    const batch = writeBatch(db);

    if (!existing.exists()) {
      const newThread = sanitizeChatThreadForWrite({
        ...params.baseThread,
        supervisionStatus: 'none',
        lastMessage: sanitizedMsg.body,
        lastSenderUid: sanitizedMsg.senderUid,
        lastSenderRole: sanitizedMsg.senderRole,
        lastMessageAt: sanitizedMsg.createdAt,
        updatedAt: sanitizedMsg.createdAt,
      });
      batch.set(threadRef, newThread);
    } else {
      batch.update(threadRef, {
        lastMessage: sanitizedMsg.body,
        lastSenderUid: sanitizedMsg.senderUid,
        lastSenderRole: sanitizedMsg.senderRole,
        lastMessageAt: sanitizedMsg.createdAt,
        updatedAt: sanitizedMsg.createdAt,
      });
    }

    batch.set(msgRef, sanitizedMsg);

    if (params.notification && !params.notification.userUid.startsWith('seed-')) {
      batch.set(
        doc(db, 'notifications', params.notification.notificationId),
        params.notification
      );
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `trade_chats/${params.baseThread.threadId}/messages/${params.message.messageId}`
    );
  }
}

export async function requestChatSupervisionInFirestore(params: {
  baseThread: TradeChatThread;
  requesterUid: string;
  requesterRole: 'buyer' | 'seller';
  reason: string;
  systemMessage: TradeChatMessage;
}): Promise<void> {
  if (!db) return;
  try {
    const threadRef = doc(db, 'trade_chats', params.baseThread.threadId);
    const existing = await getDoc(threadRef);
    if (!existing.exists()) {
      await setDoc(
        threadRef,
        sanitizeChatThreadForWrite({
          ...params.baseThread,
          supervisionStatus: 'none',
        })
      );
    }

    const now = params.systemMessage.createdAt;
    const sanitizedMsg = sanitizeChatMessageForWrite(params.systemMessage);
    const batch = writeBatch(db);

    batch.update(threadRef, {
      supervisionStatus: 'requested',
      supervisionRequestedByUid: params.requesterUid.slice(0, 128),
      supervisionRequestedByRole: params.requesterRole,
      supervisionReason: params.reason.trim().slice(0, 300),
      supervisionRequestedAt: now,
      lastMessage: sanitizedMsg.body,
      lastSenderUid: sanitizedMsg.senderUid,
      lastSenderRole: sanitizedMsg.senderRole,
      lastMessageAt: now,
      updatedAt: now,
    });

    batch.set(
      doc(
        db,
        'trade_chats',
        params.baseThread.threadId,
        'messages',
        sanitizedMsg.messageId
      ),
      sanitizedMsg
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `trade_chats/${params.baseThread.threadId}`
    );
  }
}
