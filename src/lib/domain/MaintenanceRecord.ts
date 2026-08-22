export type MaintenanceStatus =
	'reported' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export class MaintenanceRecord {
	id = '';
	rentalId = '';
	vendorId = '';
	vendor = '';
	vendorName = '';
	title = '';
	description = '';
	reportedDate = '';
	scheduledDate = '';
	completedDate = '';
	status: MaintenanceStatus = 'reported';
	estimatedCost = 0;
	actualCost = 0;
	notes = '';
	created = '';
	updated = '';
	constructor(data: Partial<MaintenanceRecord> = {}) {
		Object.assign(this, data);
	}
}
