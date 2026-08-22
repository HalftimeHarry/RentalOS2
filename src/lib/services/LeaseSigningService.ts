import { PDFDocument } from 'pdf-lib';

export type LeaseSigningAssets = {
	lease: Blob;
	signature: Blob;
	initials: Blob;
};

export class LeaseSigningService {
	async createSignedAgreement({ lease, signature, initials }: LeaseSigningAssets): Promise<File> {
		const pdf = await PDFDocument.load(await lease.arrayBuffer());
		const signatureImage = await pdf.embedPng(await signature.arrayBuffer());
		const initialsImage = await pdf.embedPng(await initials.arrayBuffer());
		const page = pdf.getPages().at(-1);
		if (!page) throw new Error('The lease PDF has no pages.');

		const { width } = page.getSize();
		const signatureWidth = Math.min(180, width * 0.3);
		const signatureScale = signatureWidth / signatureImage.width;
		const initialsWidth = Math.min(70, width * 0.12);
		const initialsScale = initialsWidth / initialsImage.width;
		page.drawImage(signatureImage, {
			x: width - signatureWidth - 48,
			y: 48,
			width: signatureWidth,
			height: signatureImage.height * signatureScale
		});
		page.drawImage(initialsImage, {
			x: width - initialsWidth - 48,
			y: 18,
			width: initialsWidth,
			height: initialsImage.height * initialsScale
		});

		const bytes = await pdf.save();
		const buffer = new ArrayBuffer(bytes.byteLength);
		new Uint8Array(buffer).set(bytes);
		return new File([buffer], 'signed-lease-agreement.pdf', { type: 'application/pdf' });
	}
}
