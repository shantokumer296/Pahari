export interface Profile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  emailVerified: boolean;
  isBanned: boolean;
  createdAt: string;
}

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  isAvailable: boolean;
  createdAt: string;
}

export interface CartItem extends FoodItem {
  qty: number;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Preparing' | 'On the Way' | 'Delivered' | 'Cancelled';

export interface Order {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  userMobile: string;
  items: OrderItem[];
  totalAmount: number;
  deliveryAddress: string;
  status: OrderStatus;
  adminResponse?: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  message: string;
  adminResponse?: string;
  createdAt: string;
}
