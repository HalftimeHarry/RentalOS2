import { describe, expect, it } from 'vitest';
import { RentPayment } from './RentPayment';

describe('RentPayment', () => {
	it('calculates the remaining balance', () => {
		const payment = new RentPayment({ amountDue: 2450, amountPaid: 1000, status: 'partial' });

		expect(payment.getBalanceDue()).toBe(1450);
		expect(payment.isPaid()).toBe(false);
	});

	it('treats waived payments as settled', () => {
		expect(new RentPayment({ status: 'waived' }).isPaid()).toBe(true);
	});
});
