export class RentalImage {
	id = '';
	rentalId = '';
	maintenanceId = '';
	expenseId = '';
	title = '';
	description = '';
	imageType = '';
	fileName = '';
	takenDate = '';
	created = '';
	updated = '';
	constructor(data: Partial<RentalImage> = {}) {
		Object.assign(this, data);
	}
}
