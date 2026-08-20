const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:7037";

console.log("API_BASE_URL:", API_BASE_URL);

export async function initializePayment(data: {
  name: string;
  fplTeamName: string;
  email: string;
  customerPhone: string;
}) {
  const response = await fetch(`${API_BASE_URL}/api/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const responseText = await response.text();

  console.log("Status:", response.status);
  console.log("Response:", responseText);

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${responseText}`);
  }

  return JSON.parse(responseText);
}

export interface Gameweek {
  id: number;
  name: string;
}

export async function getCurrentGameweek(): Promise<Gameweek> {
  const response = await fetch(`${API_BASE_URL}/api/gameweeks/current`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch current gameweek.");
  }

  return response.json();
}

export interface Payment {
  id: string;
  gameweek: number;
  name: string;
  fplTeamName: string;
  email: string;
  customerPhone: string;
  paymentChannel: string | null;
  amount: number;
  currency: string;
  status: string;
  reference: string;
  paystackId: number | null;
  createdAt: string;
  paidAt: string | null;
}

export async function getPaymentByReference(
  reference: string,
): Promise<Payment> {
  const response = await fetch(`${API_BASE_URL}/api/payments/${reference}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Payment not found.");
    }

    throw new Error("Failed to fetch payment.");
  }

  return response.json();
}

export async function getPayments(gameweek?: number): Promise<Payment[]> {
  const url = gameweek
    ? `${API_BASE_URL}/api/payments?gameweek=${gameweek}`
    : `${API_BASE_URL}/api/payments`;

  const response = await fetch(url, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch payments.");
  }

  return response.json();
}

export async function getGameweeks(): Promise<Gameweek[]> {
  const response = await fetch(`${API_BASE_URL}/api/gameweeks`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch gameweeks.");
  }

  return response.json();
}
