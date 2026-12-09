import type { CustomerDetails, DeliveryLocation } from '../types';

// A saved account address wins; an anonymous GPS/manual draft fills only accounts without one.
export function checkoutAddress(customer: CustomerDetails, location: DeliveryLocation, hasSavedAddress: boolean): CustomerDetails {
  if (hasSavedAddress || !location.address) return customer;
  return { ...customer, addressLine1: location.addressLine1 || location.address,
    addressLine2: location.addressLine2 ?? '', landmark: location.landmark ?? '',
    city: location.city || 'Prayagraj', state: location.state || 'Uttar Pradesh', pincode: location.pincode,
    lat: location.lat, lng: location.lng, locationSource: location.locationSource };
}
