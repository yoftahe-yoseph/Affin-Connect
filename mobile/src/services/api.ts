import axios, { AxiosError } from 'axios';
import type { PublicShopDirectoryItem, Shop, ShopAvailabilityStatus } from '../types';
import { DEFAULT_API_BASE_URL, type ShopProfileValidationInput } from '../utils/shopDirectory';
import { auth } from './firebase';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export class MobileApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; fieldErrors?: Record<string, string> }
  ) {
    super(message);
    this.name = 'MobileApiError';
    this.status = status;
    this.code = options?.code;
    this.fieldErrors = options?.fieldErrors;
  }
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) {
    throw new MobileApiError('Please sign in to perform this action.', 401, {
      code: 'UNAUTHENTICATED',
    });
  }
  return { Authorization: `Bearer ${token}` };
}

function toMobileApiError(err: unknown, fallbackMessage: string): MobileApiError {
  if (err instanceof MobileApiError) return err;
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{
      error?: string;
      code?: string;
      fieldErrors?: Record<string, string>;
    }>;
    const status = axiosErr.response?.status ?? 0;
    const data = axiosErr.response?.data;
    return new MobileApiError(
      data?.error || axiosErr.message || fallbackMessage,
      status,
      {
        code: data?.code,
        fieldErrors: data?.fieldErrors,
      }
    );
  }
  return new MobileApiError(
    err instanceof Error ? err.message : fallbackMessage,
    500
  );
}

export interface ListPublicShopsParams {
  q?: string;
  category?: string;
  location?: string;
  availability?: 'all' | 'active' | 'temporarily_closed';
  sortBy?: 'featured' | 'rating' | 'newest';
  page?: number;
  pageSize?: number;
}

export interface ListPublicShopsResponse {
  shops: PublicShopDirectoryItem[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export async function fetchPublicShops(
  params: ListPublicShopsParams = {}
): Promise<ListPublicShopsResponse> {
  try {
    const res = await apiClient.get<ListPublicShopsResponse>('/api/shops', {
      params,
    });
    return res.data;
  } catch (err) {
    throw toMobileApiError(err, 'Unable to load Discover Shops directory.');
  }
}

export async function fetchPublicShopById(
  shopId: string
): Promise<PublicShopDirectoryItem> {
  try {
    const res = await apiClient.get<{ shop: PublicShopDirectoryItem }>(
      `/api/shops/${encodeURIComponent(shopId)}`
    );
    return res.data.shop;
  } catch (err) {
    throw toMobileApiError(err, 'Unable to load shop details.');
  }
}

export interface MyShopsResponse {
  shops: Shop[];
  verificationByShopId: Record<string, string>;
  accountPhone?: string | null;
}

export async function fetchMyShops(): Promise<MyShopsResponse> {
  try {
    const headers = await getBearerHeaders();
    const res = await apiClient.get<MyShopsResponse>('/api/shops/me', { headers });
    return res.data;
  } catch (err) {
    throw toMobileApiError(err, 'Unable to load your seller shops.');
  }
}

export async function createShopProfileApi(
  payload: ShopProfileValidationInput
): Promise<{ shop: Shop; verificationRequired: boolean }> {
  try {
    const headers = await getBearerHeaders();
    const res = await apiClient.post<{ shop: Shop; verificationRequired?: boolean }>(
      '/api/shops',
      payload,
      { headers }
    );
    return {
      shop: res.data.shop,
      verificationRequired: Boolean(res.data.verificationRequired),
    };
  } catch (err) {
    throw toMobileApiError(err, 'Unable to create shop profile.');
  }
}

export async function updateShopProfileApi(
  shopId: string,
  payload: ShopProfileValidationInput
): Promise<{ shop: Shop }> {
  try {
    const headers = await getBearerHeaders();
    const res = await apiClient.put<{ shop: Shop }>(
      `/api/shops/${encodeURIComponent(shopId)}`,
      payload,
      { headers }
    );
    return res.data;
  } catch (err) {
    throw toMobileApiError(err, 'Unable to update shop profile.');
  }
}

export async function updateShopAvailabilityApi(
  shopId: string,
  availabilityStatus: ShopAvailabilityStatus,
  isPublished?: boolean
): Promise<{ shop: Shop }> {
  try {
    const headers = await getBearerHeaders();
    const res = await apiClient.patch<{ shop: Shop }>(
      `/api/shops/${encodeURIComponent(shopId)}/status`,
      {
        availabilityStatus,
        ...(isPublished !== undefined ? { isPublished } : {}),
      },
      { headers }
    );
    return res.data;
  } catch (err) {
    throw toMobileApiError(err, 'Unable to update shop status.');
  }
}
