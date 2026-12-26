// BusinessService endpoints report the outcome as `status`, older ones as `success`.
export const resultFlag = body => body?.success ?? body?.status;

// SaveBusinessProfile succeeded: either {success: true, data: [{Status: 1}]}
// or the BusinessService form {status: true, message}.
export const getBusinessProfileSaveResult = body => {
  const row = Array.isArray(body?.data) ? body.data[0] : body?.data;
  const flag = resultFlag(body);
  const hasStatus = row != null && typeof row === 'object' && row.Status != null;
  return {
    saved: flag !== false && (hasStatus ? Number(row.Status) === 1 : flag === true),
    message: (hasStatus && row.Message) || body?.message || '',
  };
};

// The admin panel marks an approved business as "Confirm"; older records use "Approved".
const APPROVED_STATUSES = new Set(['approved', 'approve', 'confirm', 'confirmed']);
export const isBusinessApproved = status =>
  APPROVED_STATUSES.has(String(status ?? '').trim().toLowerCase());

// The backend sometimes replies HTTP 200/success=true with no profile fields.
// This is not a confirmed deletion, approval, or a usable business profile.
export const isIncompleteBusinessProfileError = error => {
  const details = error?.data?.data?.businessDetails;
  return error?.status === 200 && error.data?.success === true &&
    details != null && typeof details === 'object' && !Array.isArray(details) &&
    Object.keys(details).length === 0;
};
