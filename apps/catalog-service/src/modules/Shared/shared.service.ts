import { PrismaService } from '../prisma/prisma.service';

export class SharedService {
  constructor(public readonly prisma: PrismaService) {}
}
