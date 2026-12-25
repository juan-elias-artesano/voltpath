export interface AffiliatePartner {
  id: string;
  name: string;
}

/**
 * Intentionally empty at launch. Add a partner only after its programme has
 * approved the site and the terms/disclosure wording has been reviewed.
 */
export const AFFILIATE_PARTNERS: AffiliatePartner[] = [];
