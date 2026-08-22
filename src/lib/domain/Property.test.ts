import { describe, expect, it } from 'vitest';
import { Property } from './Property';
import {
	buildUpcomingLeaseRecord,
	canUploadDamageReport,
	choosePrimaryLeaseRecord,
	isLeaseMoveInReady,
	resolveLeaseRecordToActivate
} from '$lib/repositories/PropertyRepository';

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

	it('creates an upcoming lease without overwriting the active lease', () => {
		const property = new Property({
			id: 'property-1',
			name: 'B Street Residence',
			rentalData: {
				leaseStatus: 'active',
				monthlyRent: 2450,
				securityDeposit: 500,
				rentDueDay: 1
			}
		});

		const nextLease = buildUpcomingLeaseRecord(property, '2026-10-01');

		expect(nextLease.leaseStatus).toBe('upcoming');
		expect(nextLease.leaseStartDate).toBe('2026-10-01');
		expect(nextLease.leaseEndDate).toBe('2026-12-30');
		expect(nextLease.rentDue).toBe('2026-10-01');
		expect(nextLease.important_docs).toEqual(['credit_report', 'signed_lease', 'damage_report']);
		expect(property.rentalData.leaseStatus).toBe('active');
	});

	it('prefers the upcoming lease over the active lease when a future move-in is scheduled', () => {
		const activeLease = { leaseStatus: 'active', leaseStartDate: '2026-08-15' };
		const upcomingLease = { leaseStatus: 'upcoming', leaseStartDate: '2026-09-01' };

		expect(choosePrimaryLeaseRecord([activeLease, upcomingLease])).toEqual(upcomingLease);
	});

	it('activates the selected upcoming lease row instead of a different property lease', () => {
		const activeLease = { id: 'active-id', leaseStatus: 'active', leaseStartDate: '2026-08-15' };
		const upcomingLease = { id: 'upcoming-id', leaseStatus: 'upcoming', leaseStartDate: '2026-10-01' };
		const property = new Property({ rentalData: { id: 'upcoming-id', leaseStatus: 'upcoming' } });

		expect(resolveLeaseRecordToActivate(property, [activeLease, upcomingLease])).toEqual(upcomingLease);
	});

	it('requires a real move-in date before a lease can be marked ready', () => {
		expect(isLeaseMoveInReady('upcoming', '')).toBe(false);
		expect(isLeaseMoveInReady('upcoming', '2026-09-30')).toBe(true);
		expect(isLeaseMoveInReady('active', '2026-09-30')).toBe(true);
		expect(isLeaseMoveInReady('', '')).toBe(false);
	});

	it('keeps the damage report workflow available once the lease is active', () => {
		expect(canUploadDamageReport('active')).toBe(true);
		expect(canUploadDamageReport('upcoming')).toBe(true);
		expect(canUploadDamageReport('expired')).toBe(false);
		expect(canUploadDamageReport('')).toBe(false);
	});

	it('reports availability from the aggregate root', () => {
		expect(new Property({ status: 'active', availability: 'available' }).isAvailable()).toBe(true);
		expect(new Property({ status: 'active', availability: 'occupied' }).isAvailable()).toBe(false);
	});
});
