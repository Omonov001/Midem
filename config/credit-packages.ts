import "server-only";

export interface CreditPackage {
  id: string;
  credits: number;
  price: number;
  currency: "USD";
  active: boolean;
}

export const CREDIT_PACKAGES: CreditPackage[] = [
  {
    id: "mi-100",
    credits: 100,
    price: 1,
    currency: "USD",
    active: true,
  },
  {
    id: "mi-500",
    credits: 500,
    price: 5,
    currency: "USD",
    active: true,
  },
  {
    id: "mi-1000",
    credits: 1000,
    price: 10,
    currency: "USD",
    active: true,
  },
  {
    id: "mi-5000",
    credits: 5000,
    price: 50,
    currency: "USD",
    active: true,
  },
];
