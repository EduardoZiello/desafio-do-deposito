import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../services/firebaseConfig";

import { doc, getDoc, setDoc } from "firebase/firestore";

type Challenge = {
  id: string;
  name: string;
  total: number;
  depositCount: number;
  selectedNumbers: number[];
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
};

type ChallengeContextData = {
  challenges: Challenge[];

  addChallenge: (challenge: Challenge) => void;

  updateChallenge: (id: string, selectedNumbers: number[]) => void;
  removeChallenge: (id: string) => void;
};

const ChallengeContext = createContext<ChallengeContextData>(
  {} as ChallengeContextData,
);
async function saveChallengesToFirebase(challengesData: Challenge[]) {
  const user = auth.currentUser;

  if (!user) return;

  await setDoc(doc(db, "users", user.uid), {
    challenges: challengesData,
  });
}

export function ChallengeProvider({ children }: any) {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  async function loadChallengesFromFirebase() {
    const user = auth.currentUser;

    if (!user) return;

    const docRef = doc(db, "users", user.uid);

    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();

      if (data.challenges) {
        setChallenges(data.challenges);
      }
    }
  }
  useEffect(() => {
    loadChallenges();

    setTimeout(() => {
      loadChallengesFromFirebase();
    }, 1000);
  }, []);
  useEffect(() => {
    saveChallenges(challenges);

    saveChallengesToFirebase(challenges);
  }, [challenges]);

  function addChallenge(challenge: Challenge) {
    const now = Date.now();

    const startedAt = challenge.selectedNumbers.length > 0 ? now : undefined;

    const completedAt =
      challenge.selectedNumbers.length >= challenge.depositCount
        ? now
        : undefined;

    setChallenges((prev) => [
      ...prev,
      {
        ...challenge,
        ...(startedAt !== undefined ? { startedAt } : {}),
        ...(completedAt !== undefined ? { completedAt } : {}),
      },
    ]);
  }

  function updateChallenge(id: string, selectedNumbers: number[]) {
    setChallenges((prev) =>
      prev.map((challenge) => {
        if (challenge.id !== id) return challenge;

        const now = Date.now();

        const startedAt =
          challenge.startedAt || (selectedNumbers.length > 0 ? now : undefined);

        const isCompleted = selectedNumbers.length >= challenge.depositCount;

        const completedAt = isCompleted
          ? challenge.completedAt || now
          : undefined;

        const updatedChallenge = {
          ...challenge,
          selectedNumbers,
        };

        if (startedAt !== undefined) {
          Object.assign(updatedChallenge, { startedAt });
        }

        if (completedAt !== undefined) {
          Object.assign(updatedChallenge, { completedAt });
        } else {
          delete (updatedChallenge as any).completedAt;
        }

        return updatedChallenge;
      }),
    );
  }
  function removeChallenge(id: string) {
    setChallenges((prev) => prev.filter((challenge) => challenge.id !== id));
  }
  async function saveChallenges(challengesData: Challenge[]) {
    await AsyncStorage.setItem("@desafios", JSON.stringify(challengesData));
  }

  async function loadChallenges() {
    const storage = await AsyncStorage.getItem("@desafios");

    if (storage) {
      setChallenges(JSON.parse(storage));
    }
  }

  return (
    <ChallengeContext.Provider
      value={{
        challenges,
        addChallenge,
        updateChallenge,
        removeChallenge,
      }}
    >
      {children}
    </ChallengeContext.Provider>
  );
}

export function useChallenges() {
  return useContext(ChallengeContext);
}
