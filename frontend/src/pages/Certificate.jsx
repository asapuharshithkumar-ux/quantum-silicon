useEffect(() => {
    let active = true;

    async function verifyEligibility() {
      setChecking(true);
      try {
        const [profile, modsRes, attemptsA, attemptsB, progressA, progressB] =
          await Promise.all([
            apiRequest("/auth/me").catch(() => null),
            apiRequest("/modules/").catch(() => []),
            apiRequest("/quiz/my-attempts").catch(() => []),
            apiRequest("/quiz/attempts").catch(() => []),
            apiRequest("/modules/progress").catch(() => null),
            apiRequest("/progress").catch(() => null),
          ]);
        if (!active) return;

        if (profile?.full_name) setStudentName(profile.full_name);
        if (profile?.roll_number) setRollNumber(profile.roll_number);

        const modules = Array.isArray(modsRes) ? modsRes : [];
        const allAttempts = [
          ...(Array.isArray(attemptsA) ? attemptsA : attemptsA?.attempts || []),
          ...(Array.isArray(attemptsB) ? attemptsB : attemptsB?.attempts || []),
          ...(Array.isArray(progressA) ? progressA : progressA?.progress || []),
          ...(Array.isArray(progressB) ? progressB : progressB?.progress || []),
        ];
        const passedIds = extractPassedModuleIds(allAttempts);

        const completedCount = modules.filter(
          (m) =>
            m?.is_completed ||
            m?.completed ||
            m?.passed ||
            passedIds.has(String(m?.id))
        ).length;

        if (modules.length > 0 && completedCount === modules.length) {
          setIsUnlocked(true);
        } else {
          setIsUnlocked(false);
          setProgressText(
            `You have completed ${completedCount} of ${modules.length || 3} modules.`
          );
        }
      } finally {
        if (active) setChecking(false);
      }
    }

    verifyEligibility();
    return () => {
      active = false;
    };
  }, []);