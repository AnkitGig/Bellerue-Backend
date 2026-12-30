import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { savedAddressService } from './savedAddress.service';

export const savedAddressController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const customerId = req.user!.customerId;
    if (!customerId) throw new ApiError(403, 'Customer account required.');
    const data = await savedAddressService.list(customerId);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Saved addresses fetched successfully',
      data,
    });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const customerId = req.user!.customerId;
    if (!customerId) throw new ApiError(403, 'Customer account required.');
    const data = await savedAddressService.create(customerId, req.body);
    res.status(201).json({
      success: true,
      statusCode: 201,
      message: 'Saved address added successfully',
      data,
    });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const customerId = req.user!.customerId;
    if (!customerId) throw new ApiError(403, 'Customer account required.');
    const data = await savedAddressService.update(String(req.params.id), customerId, req.body);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Saved address updated successfully',
      data,
    });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const customerId = req.user!.customerId;
    if (!customerId) throw new ApiError(403, 'Customer account required.');
    const data = await savedAddressService.remove(String(req.params.id), customerId);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Saved address deleted successfully',
      data,
    });
  }),
};
