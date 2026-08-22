import { describe, expect, it } from 'vitest';
import { LeaseSigningService } from './LeaseSigningService';

describe('LeaseSigningService', () => {
	it('creates a simple lease document for the property record', async () => {
		const service = new LeaseSigningService();
		const lease = await service.createLeaseDocument({
			lessorName: 'Bill Fake',
			lesseeName: '',
			propertyName: '2728 B Street #102',
			address: '2728 B Street #102, San Diego, CA, 92102'
		});

		expect(lease.name).toBe('lease-template.pdf');
		expect(lease.type).toBe('application/pdf');
		expect(lease.size).toBeGreaterThan(0);
	});
});
