import { requireSupabase } from '../lib/supabase';
import { fail } from './store';

export interface BusinessSettings {
  legal_name: string; website_url: string; identity_confirmed: boolean; receipt_note: string;
  terms: string; privacy: string; refunds: string; shipping: string;
}
export const emptyBusiness: BusinessSettings = { legal_name: '', website_url: '', identity_confirmed: false, receipt_note: '', terms: '', privacy: '', refunds: '', shipping: '' };
export async function fetchBusinessSettings(): Promise<BusinessSettings> {
  const { data, error } = await requireSupabase().from('business_public_settings').select('*').single();
  if (error) fail(error);
  return data;
}
export async function saveBusinessSettings(settings: BusinessSettings) {
  const { error } = await requireSupabase().rpc('save_business_settings', { p_settings: settings });
  if (error) fail(error);
}
export interface BusinessReport {
  summary: { transactions: number; cancelled: number; failed: number; pending: number };
  totals: { paid_orders: number; gross_paise: number; discount_paise: number; tax_paise: number; collected_paise: number; refunded_paise: number; net_paise: number; fees_paise: number };
  methods: { method: string; paid_orders: number; collected_paise: number; refunded_paise: number; net_paise: number }[];
  products: { product_id: string; variant_id: string; product_name: string; variant_name: string; sku: string; quantity: number; gross_paise: number }[];
}
export interface InventoryPeriodRow { variant_id: string; product_name: string; variant_name: string; sku: string; opening: number; stock_in: number; stock_out: number; closing: number; closing_reserved: number }
export async function fetchBusinessReport(from: string, to: string, channel: string, method: string, product: string): Promise<BusinessReport> {
  const { data, error } = await requireSupabase().rpc('business_sales_report', { p_from: from, p_to: to, p_channel: channel || null, p_method: method || null, p_product: product || null });
  if (error) fail(error);
  return data;
}
export async function fetchInventoryPeriod(from: string, to: string): Promise<InventoryPeriodRow[]> {
  const { data, error } = await requireSupabase().rpc('inventory_period_report', { p_from: from, p_to: to });
  if (error) fail(error);
  return data;
}
