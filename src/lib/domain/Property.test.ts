import { describe, expect, it } from 'vitest';
import { Property } from './Property';

describe('Property aggregate', () => {
	it('hydrates rental data and related records in one aggregate', () => {
		const property = new Property({
			name: 'B Street Residence',
			rentalData: { propertyName: 'B Street Residence', monthlyRent: 2450, leaseStatus: 'active' },
			payments: [{ amountDue: 2450, amountPaid: 2450, status: 'paid' }],
			expenses: [{ description: 'Plumbing visit', amount: 300, category: 'repair' }],
			vendors: [{ name: 'ClearFlow Plumbing', vendorTypes: ['plumbing'] }]
		});

		expect(property.rentalData.isLeaseActive()).toBe(true);
		expect(property.payments).toHaveLength(1);
		expect(property.expenses[0].amount).toBe(300);
		expect(property.vendors[0].vendorTypes).toContain('plumbing');
	});

	it('reports availability from the aggregate root', () => {
		expect(new Property({ status: 'active', availability: 'available' }).isAvailable()).toBe(true);
		expect(new Property({ status: 'active', availability: 'occupied' }).isAvailable()).toBe(false);
	});
});
