import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { EXERCISES } from '../src/constants/exercises.js';
const prisma = new PrismaClient();
async function main() {
    for (const exercise of EXERCISES) {
        await prisma.exercise.upsert({
            where: { id: exercise.id },
            update: {
                name: exercise.name,
                primaryMuscle: exercise.primaryMuscle,
                category: exercise.category,
            },
            create: {
                id: exercise.id,
                name: exercise.name,
                primaryMuscle: exercise.primaryMuscle,
                category: exercise.category,
            },
        });
    }
    const adminEmail = 'demo@liftos.app';
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existing) {
        const passwordHash = await argon2.hash('DemoPass123!', {
            type: argon2.argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1,
        });
        const user = await prisma.user.create({
            data: {
                email: adminEmail,
                name: 'LiftOS Demo',
                passwordHash,
                hasCompletedOnboarding: true,
                subscriptions: {
                    create: {
                        provider: 'POLAR',
                        planCode: 'pro-monthly',
                        status: 'ACTIVE',
                        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
                    },
                },
            },
        });
        await prisma.authIdentity.create({
            data: {
                userId: user.id,
                provider: 'EMAIL',
                providerSubjectId: user.email,
            },
        });
    }
}
main()
    .then(async () => {
    await prisma.$disconnect();
})
    .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
});
