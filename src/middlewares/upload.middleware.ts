import { upload } from '../config/storage';

export const uploadSingleDocument = upload.single('file');
