export type UtilityCollectionStatus = 'collected' | 'pending';

export class UtilityCollection {
	id = '';
	provider = '';
	service = '';
	amount = 0;
	billingDate = '';
	status: UtilityCollectionStatus = 'pending';
	durring: string[] = [];
	durringTitle = '';
	notes = '';

	constructor(data: Partial<UtilityCollection> = {}) {
		Object.assign(this, data);
	}
}
