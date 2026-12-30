import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { authService } from './auth.service';

export const authController = {
  operatorPlans: asyncHandler(async (_req: Request, res: Response) => {
    res.json({ success: true, data: authService.getOperatorPlans() });
  }),

  searchOperators: asyncHandler(async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '');
    const data = await authService.searchOperators(q);
    res.json({ success: true, data });
  }),

  lookupOperator: asyncHandler(async (req: Request, res: Response) => {
    const vat = String(req.query.vat ?? '');
    const result = await authService.lookupOperatorByVat(vat);
    res.json({ success: true, data: result });
  }),

  registerOperator: asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
    const result = await authService.registerOperator(req.body, files);
    res.status(201).json({ success: true, statusCode: 201, message: 'Operator application submitted', data: result });
  }),

  registerDriver: asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
    const result = await authService.registerDriver(req.body, files);
    res.status(201).json({ success: true, statusCode: 201, message: 'Driver application submitted', data: result });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body.email, req.body.password);
    res.status(200).json({ success: true, statusCode: 200, message: 'Login successful', data: result });
  }),

  register: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, statusCode: 201, message: 'Account created successfully', data: result });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.refresh(req.body.refreshToken);
    res.status(200).json({ success: true, statusCode: 200, data: result });
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.me(req.user!.id);
    res.status(200).json({ success: true, statusCode: 200, data: user });
  }),

  updateProfile: asyncHandler(async (req: Request, res: Response) => {
    const avatarUrl = req.file ? `/uploads/${req.file.filename}` : undefined;
    const user = await authService.updateProfile(req.user!.id, req.body, avatarUrl);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Profile updated successfully',
      data: user,
    });
  }),

  changePassword: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.changePassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword
    );
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Password changed successfully',
      data,
    });
  }),

  forgotPassword: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.forgotPassword(req.body.email);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'OTP sent to your email successfully',
      data,
    });
  }),

  resetPassword: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.resetPassword(
      req.body.email,
      req.body.otp,
      req.body.newPassword
    );
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Password reset successfully',
      data,
    });
  }),
};
