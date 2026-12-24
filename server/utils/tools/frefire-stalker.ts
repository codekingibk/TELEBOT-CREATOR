import axios from 'axios';

export interface FreefireStalkerInput {
  userId: string;
}

export interface FreefireStalkerOutput {
  id: string;
  nickname: string;
}

export async function freefireStalkerHandler(input: FreefireStalkerInput): Promise<FreefireStalkerOutput> {
  if (!input.userId || input.userId.trim().length === 0) {
    throw new Error('User ID is required');
  }

  try {
    const data = {
      "voucherPricePoint.id": 8050,
      "voucherPricePoint.price": "",
      "voucherPricePoint.variablePrice": "",
      "email": "",
      "n": "",
      "userVariablePrice": "",
      "order.data.profile": "",
      "user.userId": input.userId,
      "voucherTypeName": "FREEFIRE",
      "affiliateTrackingId": "",
      "impactClickId": "",
      "checkoutId": "",
      "tmwAccessToken": "",
      "shopLang": "in_ID",
    };

    const response = await axios.post('https://order.codashop.com/id/initPayment.action', data, {
      timeout: 15000,
      headers: {
        "Content-Type": "application/json; charset=utf-8"
      }
    });

    const nickname = response.data?.confirmationFields?.roles?.[0]?.role;
    
    if (!nickname) {
      throw new Error('User not found or invalid ID');
    }

    return {
      id: input.userId,
      nickname
    };
  } catch (error: any) {
    throw new Error(`Free Fire lookup failed: ${error.message}`);
  }
}
