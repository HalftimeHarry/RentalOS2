export type RentPaymentStatus = 'due' | 'paid' | 'partial' | 'late' | 'waived';
export type PaymentMethod = 'cash' | 'check' | 'bank_transfer' | 'card' | 'other';
export type PaymentType = 'rent' | 'SDG&E' | 'AT&T';

export class RentPayment {
	id = '';
	rentalId = '';
	amountDue = 0;
	amountPaid = 0;
	dueDate = '';
	paidDate = '';
	paymentMethod: PaymentMethod = 'bank_transfer';
	type: PaymentType = 'rent';
	status: RentPaymentStatus = 'due';
	notes = '';
	created = '';
	updated = '';
	constructor(data: Partial<RentPayment> = {}) {
		Object.assign(this, data);
	}
	isPaid(): boolean {
		return this.status === 'paid' || this.status === 'waived';
	}
	getBalanceDue(): number {
		return Math.max(0, this.amountDue - this.amountPaid);
	}
}
