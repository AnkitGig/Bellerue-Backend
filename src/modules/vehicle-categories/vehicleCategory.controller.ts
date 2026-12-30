import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { createVehicleCategorySchema, updateVehicleCategorySchema } from './vehicleCategory.schema';
import { vehicleCategoryService } from './vehicleCategory.service';

export const vehicleCategoryController = {
  listPublic: asyncHandler(async (_req: Request, res: Response) => {
    const data = await vehicleCategoryService.list(true);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Services fetched successfully',
      data,
    });
  }),

  listAdmin: asyncHandler(async (_req: Request, res: Response) => {
    const data = await vehicleCategoryService.list(false);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Vehicle categories fetched successfully',
      data,
    });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await vehicleCategoryService.getById(String(req.params.id));
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const parsed = createVehicleCategorySchema.parse(req.body);
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : undefined;
    const data = await vehicleCategoryService.create(parsed, imageUrl);
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateVehicleCategorySchema.parse(req.body);
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : undefined;
    const data = await vehicleCategoryService.update(String(req.params.id), parsed, imageUrl);
    res.json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const data = await vehicleCategoryService.remove(String(req.params.id));
    res.json({ success: true, data });
  }),
};
