export interface CreateCustomerIdEvent {
  userId: string;
  email: string;
  name?: string;
}

export interface updateCustomerEmailEvent {
  customerId: string;
  email: string;
}
