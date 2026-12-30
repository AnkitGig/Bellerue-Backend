import { upload } from '../config/storage';

export const uploadSingleDocument = upload.single('file');
export const uploadCategoryImage = upload.single('image');
export const uploadAvatar = upload.single('avatar');

export const uploadOperatorRegistrationDocs = upload.fields([
  { name: 'companyRegDoc', maxCount: 1 },
  { name: 'brusselsLicenseDoc', maxCount: 1 },
  { name: 'flandersLicenseDoc', maxCount: 1 },
  { name: 'walloniaLicenseDoc', maxCount: 1 },
]);

export const uploadDriverRegistrationDocs = upload.fields([
  { name: 'idDoc', maxCount: 1 },
  { name: 'drivingLicenceDoc', maxCount: 1 },
  { name: 'driverCardDoc', maxCount: 1 },
]);
