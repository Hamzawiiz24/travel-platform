import { Model } from 'mongoose';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Usage: return paginate(this.postModel, { status: 'published' }, query);
export async function paginate(
  model: Model<any>,
  filter: Record<string, any>,
  options: { page?: number; limit?: number; sort?: any; populate?: any },
): Promise<Paginated<any>> {
  const page = options.page ?? 1;
  const limit = options.limit ?? 10;
  const sort = options.sort ?? '-createdAt';

  let query: any = model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit);
  if (options.populate) query = query.populate(options.populate);

  const [items, total] = await Promise.all([query.exec(), model.countDocuments(filter).exec()]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}
