import { upload } from '../config/storage';

export const uploadSingleDocument = upload.single('file');

export const uploadOperatorRegistrationDocs = upload.fields([
  { name: 'companyRegDoc', maxCount: 1 },
  { name: 'brusselsLicenseDoc', maxCount: 1 },
  { name: 'flandersLicenseDoc', maxCount: 1 },
  { name: 'walloniaLicenseDoc', maxCount: 1 },
]);
