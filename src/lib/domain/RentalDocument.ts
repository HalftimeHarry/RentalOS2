export class RentalDocument {
	id = '';
	rentalId = '';
	maintenanceId = '';
	expenseId = '';
	title = '';
	documentType = '';
	fileName = '';
	documentDate = '';
	notes = '';
	created = '';
	updated = '';
	constructor(data: Partial<RentalDocument> = {}) {
		Object.assign(this, data);
	}
}
