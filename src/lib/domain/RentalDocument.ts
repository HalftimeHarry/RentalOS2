export class RentalDocument {
	id = '';
	rentalId = '';
	maintenanceId = '';
	expenseId = '';
	title = '';
	documentType = '';
	fileName = '';
	file = '';
	agreement = '';
	sourceUrl = '';
	uploadedBy = '';
	documentDate = '';
	notes = '';
	created = '';
	updated = '';
	constructor(data: Partial<RentalDocument> = {}) {
		Object.assign(this, data);
	}
}
