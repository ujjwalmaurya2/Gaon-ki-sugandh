export function deliveryStatus(code:number|null) {
  if(code===404||code===410)return 'Device subscription expired. Reconnect notifications on that device, then create a new test campaign.';
  if(code===401||code===403)return 'Provider rejected authorization. Check the server VAPID settings and the subscribing device key.';
  if(code===429)return 'Provider rate limit reached. No automatic resend was attempted.';
  if(code&&code>=500)return 'Push provider is unavailable. No automatic resend was attempted.';
  if(code&&code>=200&&code<300)return 'Accepted by provider; phone delivery is not confirmed.';
  return code?'Provider rejected this request.':'No confirmed provider response. Check server configuration or transport; do not blindly resend.';
}
