import { describe, expect, it } from 'vitest';
import { generatePlan } from '../src/utils/plan-generator.js';
describe('generatePlan', () => {
    it('returns correct day count from frequency', () => {
        const plan = generatePlan({
            goal: 'STRENGTH',
            frequency: 'FIVE',
            equipment: 'FULL_GYM',
            experience: 'INTERMEDIATE',
            weakMuscles: [],
        });
        expect(plan).toHaveLength(5);
    });
    it('reduces set count for beginners', () => {
        const beginner = generatePlan({
            goal: 'STRENGTH',
            frequency: 'FOUR',
            equipment: 'FULL_GYM',
            experience: 'BEGINNER',
            weakMuscles: [],
        });
        expect(beginner[0].exercises[0].targetSets).toBeLessThanOrEqual(4);
    });
});
