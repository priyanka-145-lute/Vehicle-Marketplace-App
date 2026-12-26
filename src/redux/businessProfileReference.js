import * as Keychain from 'react-native-keychain';

export const isProfileReferenceId = id =>
  ['string', 'number'].includes(typeof id) && /^\d+$/.test(String(id)) && Number.isSafeInteger(Number(id)) && Number(id) > 0;

const referenceOptions = userId => ({service: `vehicle-business-profile-${userId}`});

// Store only the server-issued lookup ID, not the business details or approval status.
export const readBusinessReference = async userId => {
  if (!isProfileReferenceId(userId)) {return undefined;}
  const saved = await Keychain.getGenericPassword(referenceOptions(userId));
  if (!saved) {return undefined;}
  if (!isProfileReferenceId(saved.password)) {throw new Error('Invalid business reference');}
  return saved.password;
};

export const rememberBusinessReference = async (userId, businessProfileId) => {
  if (!isProfileReferenceId(userId) || !isProfileReferenceId(businessProfileId)) {return;}
  // A storage failure cannot turn a successful authenticated API response into a failed save.
  try {await Keychain.setGenericPassword('business-profile', String(businessProfileId), referenceOptions(userId));} catch {}
};
