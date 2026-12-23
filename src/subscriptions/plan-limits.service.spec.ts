import { PLAN_LIMITS_ENABLED, PlanLimitsService } from './plan-limits.service';
import { PlanLimitException } from './plan-limit.exception';
import type { SubscriptionsService } from './subscriptions.service';
import type { HouseholdsRepository } from '../households/households.repository';
import type { AnimalsRepository } from '../animals/animals.repository';

describe('PlanLimitsService', () => {
  const makeService = (opts: {
    isUserPremium?: boolean;
    isHouseholdPremium?: boolean;
    householdsForUser?: unknown[];
    animalsForHousehold?: unknown[];
  }) => {
    const subscriptionsService = {
      isUserPremium: jest.fn().mockResolvedValue(opts.isUserPremium ?? false),
      isHouseholdPremium: jest
        .fn()
        .mockResolvedValue(opts.isHouseholdPremium ?? false),
    } as unknown as SubscriptionsService;
    const householdsRepository = {
      listForUser: jest.fn().mockResolvedValue(opts.householdsForUser ?? []),
    } as unknown as HouseholdsRepository;
    const animalsRepository = {
      findByHousehold: jest
        .fn()
        .mockResolvedValue(opts.animalsForHousehold ?? []),
    } as unknown as AnimalsRepository;
    return new PlanLimitsService(
      subscriptionsService,
      householdsRepository,
      animalsRepository,
    );
  };

  describe('quand les limites sont desactivees', () => {
    const itWhenDisabled = PLAN_LIMITS_ENABLED ? it.skip : it;

    itWhenDisabled(
      'ouvre toutes les fonctionnalites a un foyer gratuit',
      async () => {
        const service = makeService({
          householdsForUser: [{ id: 1 }, { id: 2 }],
          animalsForHousehold: [{ id: 1 }, { id: 2 }, { id: 3 }],
        });
        await expect(
          service.assertCanJoinOrCreateHousehold(1),
        ).resolves.toBeUndefined();
        await expect(service.assertCanAddAnimal(1)).resolves.toBeUndefined();
        await expect(
          service.assertCanUploadDocument(1),
        ).resolves.toBeUndefined();
        await expect(service.assertCanUsePension(1)).resolves.toBeUndefined();
        await expect(service.assertCanUseReports(1)).resolves.toBeUndefined();
        await expect(service.assertCanUseBudget(1)).resolves.toBeUndefined();
        await expect(
          service.assertCanUseRidingSessions(1),
        ).resolves.toBeUndefined();
        await expect(
          service.assertCanUseProviderMap(1),
        ).resolves.toBeUndefined();
        await expect(
          service.assertCanUseWeightCurve(1),
        ).resolves.toBeUndefined();
        await expect(service.getHealthHistoryFloorDate(1)).resolves.toBeNull();
      },
    );
  });

  /**
   * Regles du modele economique (cahier des charges §6) : en sommeil tant que
   * PLAN_LIMITS_ENABLED est a false, reactivees automatiquement avec lui.
   */
  const describeLimits = PLAN_LIMITS_ENABLED ? describe : describe.skip;

  describeLimits('assertCanJoinOrCreateHousehold', () => {
    it('autorise un utilisateur gratuit sans foyer', async () => {
      const service = makeService({ householdsForUser: [] });
      await expect(
        service.assertCanJoinOrCreateHousehold(1),
      ).resolves.toBeUndefined();
    });

    it('bloque un utilisateur gratuit qui a deja 1 foyer', async () => {
      const service = makeService({ householdsForUser: [{ id: 1 }] });
      await expect(service.assertCanJoinOrCreateHousehold(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise un utilisateur premium meme avec plusieurs foyers', async () => {
      const service = makeService({
        isUserPremium: true,
        householdsForUser: [{ id: 1 }, { id: 2 }],
      });
      await expect(
        service.assertCanJoinOrCreateHousehold(1),
      ).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanAddAnimal', () => {
    it('autorise l ajout tant que le foyer gratuit a moins de 2 animaux', async () => {
      const service = makeService({ animalsForHousehold: [{ id: 1 }] });
      await expect(service.assertCanAddAnimal(1)).resolves.toBeUndefined();
    });

    it('bloque le 3e animal sur un foyer gratuit', async () => {
      const service = makeService({
        animalsForHousehold: [{ id: 1 }, { id: 2 }],
      });
      await expect(service.assertCanAddAnimal(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise un nombre illimite d animaux sur un foyer premium', async () => {
      const service = makeService({
        isHouseholdPremium: true,
        animalsForHousehold: [{ id: 1 }, { id: 2 }, { id: 3 }],
      });
      await expect(service.assertCanAddAnimal(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUploadDocument', () => {
    it('bloque tout document sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUploadDocument(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise les documents sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.assertCanUploadDocument(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUsePension', () => {
    it('bloque le suivi de pension sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUsePension(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise le suivi de pension sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.assertCanUsePension(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUseReports', () => {
    it('bloque l historique consolide sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUseReports(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise l historique consolide sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.assertCanUseReports(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUseBudget', () => {
    it('bloque le suivi budgetaire sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUseBudget(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise le suivi budgetaire sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.assertCanUseBudget(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUseRidingSessions', () => {
    it('bloque les seances chevaux sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUseRidingSessions(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise les seances chevaux sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(
        service.assertCanUseRidingSessions(1),
      ).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUseProviderMap', () => {
    it('bloque la carte des intervenants sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUseProviderMap(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise la carte des intervenants sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.assertCanUseProviderMap(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('assertCanUseWeightCurve', () => {
    it('bloque la courbe de poids sur un foyer gratuit', async () => {
      const service = makeService({});
      await expect(service.assertCanUseWeightCurve(1)).rejects.toThrow(
        PlanLimitException,
      );
    });

    it('autorise la courbe de poids sur un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.assertCanUseWeightCurve(1)).resolves.toBeUndefined();
    });
  });

  describeLimits('getHealthHistoryFloorDate', () => {
    it('renvoie null (pas de filtre) pour un foyer premium', async () => {
      const service = makeService({ isHouseholdPremium: true });
      await expect(service.getHealthHistoryFloorDate(1)).resolves.toBeNull();
    });

    it('renvoie une date il y a 12 mois pour un foyer gratuit', async () => {
      const service = makeService({});
      const floor = await service.getHealthHistoryFloorDate(1);
      expect(floor).not.toBeNull();
      const expected = new Date();
      expected.setUTCMonth(expected.getUTCMonth() - 12);
      expect(floor!.getUTCFullYear()).toBe(expected.getUTCFullYear());
      expect(floor!.getUTCMonth()).toBe(expected.getUTCMonth());
    });
  });
});
