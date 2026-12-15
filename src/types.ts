export const ADMIN_EMAILS = [
  'italo.luz18@hotmail.com',
  'italo.holanda28@hotmail.com',
] as const;

export type PackageCategory = 'Estúdio' | 'Evento' | 'Casamento' | 'Empresarial';

export type PaymentStatus = 'Pago' | 'Entrada Paga' | 'Pendente';

export type DeliveryStatus = 'A fazer' | 'Em edição' | 'Entregue';

export type PaymentMethod =
  | 'Pix'
  | 'Cartão de Crédito'
  | 'Cartão de Débito'
  | 'Dinheiro'
  | 'Transferência';

export type ExpenseCategory =
  | 'Equipamento'
  | 'Freelancer'
  | 'Transporte'
  | 'Estúdio'
  | 'Marketing'
  | 'Outros';

export type AppView = 'dashboard' | 'agenda' | 'packages' | 'finance' | 'clients' | 'admin';

export interface AuthorizedEmailItem {
  id: string; // normalized lowercase email
  email: string;
  displayName: string;
  notes: string;
  active: boolean;
  addedBy: string;
}

export interface StudioDoc {
  id: string;
  ownerId: string;
  ownerEmail?: string;
  ownerName?: string;
  name: string;
  sampleSeeded: boolean;
}

export interface PackageItem {
  id: string;
  ownerId: string;
  name: string;
  category: PackageCategory;
  photosCount: string;
  videosDescription: string;
  coverageHours: string;
  deliveryTimeframe: string;
  includedDescription: string;
  defaultPrice: number;
  active: boolean;
}

export interface ClientItem {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
}

export interface BookingItem {
  id: string;
  ownerId: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  packageId: string;
  packageName: string;
  isCustomPackage: boolean;
  category: PackageCategory;
  includedItems: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  location: string;
  basePrice: number;
  additionAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
  notes: string;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  bookingId: string;
  clientId: string;
  clientName: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  note: string;
}

export interface ExpenseItem {
  id: string;
  ownerId: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  notes: string;
}

export const PACKAGE_CATEGORIES: PackageCategory[] = [
  'Estúdio',
  'Casamento',
  'Evento',
  'Empresarial',
];

export const PAYMENT_STATUSES: PaymentStatus[] = ['Pago', 'Entrada Paga', 'Pendente'];

export const DELIVERY_STATUSES: DeliveryStatus[] = ['A fazer', 'Em edição', 'Entregue'];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Pix',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
  'Transferência',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Equipamento',
  'Freelancer',
  'Transporte',
  'Estúdio',
  'Marketing',
  'Outros',
];

export const FIELD_LIMITS = {
  studioName: 100,
  authorizedEmail: 128,
  authorizedDisplayName: 120,
  authorizedNotes: 500,
  packageName: 120,
  photosCount: 80,
  videosDescription: 160,
  coverageHours: 60,
  deliveryTimeframe: 80,
  includedDescription: 1000,
  clientName: 120,
  clientPhone: 40,
  clientEmail: 120,
  clientNotes: 1000,
  includedItems: 1200,
  location: 200,
  bookingNotes: 1500,
  paymentNote: 300,
  expenseDescription: 200,
  expenseNotes: 500,
} as const;
