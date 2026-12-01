import { useEffect, useRef, useState } from "react";

import { getFniRepository } from "./repository";
import {
  defaultIndicatorResponse,
  defaultSubmissionRecord,
  type FniWorkspaceSnapshot,
  type IndicatorResponse,
  type ReviewMap,
  type SchoolCycleRef,
  type SubmissionRecord,
  type UploadedPdf,
  type DocumentRequirement,
} from "./types";

type Updater<T> = T | ((current: T) => T);

function resolveUpdater<T>(current: T, updater: Updater<T>) {
  return typeof updater === "function" ? (updater as (value: T) => T)(current) : updater;
}

function emptyWorkspace(): FniWorkspaceSnapshot {
  return {
    responses: {},
    reviews: {},
    submission: defaultSubmissionRecord(),
  };
}

export function useFniWorkspace(ref: SchoolCycleRef | null) {
  const repository = getFniRepository();
  const schoolId = ref?.schoolId ?? null;
  const cycleId = ref?.cycleId ?? null;
  const [workspace, setWorkspace] = useState<FniWorkspaceSnapshot | null>(null);
  const workspaceRef = useRef<FniWorkspaceSnapshot | null>(null);
  const evidenceRef = useRef<Record<string, UploadedPdf[]>>({});
  const requirementRef = useRef<Record<string, DocumentRequirement>>({});
  const [loading, setLoading] = useState(Boolean(ref));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId || !cycleId) {
      evidenceRef.current = {};
      requirementRef.current = {};
      workspaceRef.current = null;
      setWorkspace(null);
      setLoading(false);
      setError(null);
      return;
    }

    // Cuando cambia el contexto, recargamos desde la fuente activa y reseteamos cache local.
    const activeRef = { schoolId, cycleId };
    let cancelled = false;

    async function loadWorkspace() {
      setLoading(true);
      setError(null);
      workspaceRef.current = null;
      evidenceRef.current = {};
      requirementRef.current = {};
      setWorkspace(null);

      try {
        const nextWorkspace = await repository.readWorkspace(activeRef);
        if (!cancelled) {
          workspaceRef.current = nextWorkspace;
          setWorkspace(nextWorkspace);
        }
      } catch (loadError) {
        if (!cancelled) {
          workspaceRef.current = null;
          setWorkspace(null);
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el workspace.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [cycleId, repository, schoolId]);

  const applyManagedFields = (responses: Record<string, IndicatorResponse>) => {
    const next = { ...responses };
    for (const [id, files] of Object.entries(evidenceRef.current)) {
      if (!next[id] && !files.length) continue;
      next[id] = { ...(next[id] ?? defaultIndicatorResponse()), files, file: files[0] ?? null };
    }
    for (const [id, documentRequirement] of Object.entries(requirementRef.current)) {
      next[id] = { ...(next[id] ?? defaultIndicatorResponse()), documentRequirement };
    }
    return next;
  };

  const persistResponses = async (updater: Updater<Record<string, IndicatorResponse>>) => {
    if (!ref) return;

    // Escritura optimista: la UI se actualiza primero y luego sincronizamos con la API.
    const currentWorkspace = workspaceRef.current ?? emptyWorkspace();
    const previousWorkspace = currentWorkspace;
    const responses = applyManagedFields(resolveUpdater(currentWorkspace.responses, updater));
    const nextWorkspace = {
      ...currentWorkspace,
      responses,
    };

    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    setError(null);

    try {
      await repository.saveResponses(ref, responses);
    } catch (persistError) {
      const current = workspaceRef.current;
      if (current?.responses === responses) {
        const restoredWorkspace = { ...current, responses: applyManagedFields(previousWorkspace.responses) };
        workspaceRef.current = restoredWorkspace;
        setWorkspace(restoredWorkspace);
      }
      setError(persistError instanceof Error ? persistError.message : "No se pudo guardar respuestas.");
    }
  };

  const setEvidence = (indicatorId: string, files: UploadedPdf[]) => {
    const current = workspaceRef.current;
    if (!current) return;
    evidenceRef.current[indicatorId] = files;
    const next = {
      ...current,
      responses: applyManagedFields(current.responses),
    };
    workspaceRef.current = next;
    setWorkspace(next);
  };

  const setDocumentRequirement = (indicatorId: string, documentRequirement: DocumentRequirement) => {
    const current = workspaceRef.current;
    if (!current) return;
    requirementRef.current[indicatorId] = documentRequirement;
    const next = { ...current, responses: applyManagedFields(current.responses) };
    workspaceRef.current = next;
    setWorkspace(next);
  };

  const persistReviews = async (updater: Updater<ReviewMap>) => {
    if (!ref) return;

    const currentWorkspace = workspaceRef.current ?? emptyWorkspace();
    const previousWorkspace = currentWorkspace;
    const nextReviews = resolveUpdater(currentWorkspace.reviews, updater);
    const nextWorkspace = {
      ...currentWorkspace,
      reviews: nextReviews,
    };

    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    setError(null);

    try {
      await repository.saveReviews(ref, nextReviews);
    } catch (persistError) {
      const current = workspaceRef.current;
      if (current?.reviews === nextReviews) {
        const restoredWorkspace = { ...current, reviews: previousWorkspace.reviews };
        workspaceRef.current = restoredWorkspace;
        setWorkspace(restoredWorkspace);
      }
      setError(persistError instanceof Error ? persistError.message : "No se pudo guardar revisión.");
    }
  };

  const persistSubmission = async (updater: Updater<SubmissionRecord>) => {
    if (!ref) return;

    const currentWorkspace = workspaceRef.current ?? emptyWorkspace();
    const previousWorkspace = currentWorkspace;
    const nextSubmission = resolveUpdater(currentWorkspace.submission, updater);
    const nextWorkspace = {
      ...currentWorkspace,
      submission: nextSubmission,
    };

    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    setError(null);

    try {
      await repository.saveSubmission(ref, nextSubmission);
    } catch (persistError) {
      const current = workspaceRef.current;
      if (current?.submission === nextSubmission) {
        const restoredWorkspace = { ...current, submission: previousWorkspace.submission };
        workspaceRef.current = restoredWorkspace;
        setWorkspace(restoredWorkspace);
      }
      setError(persistError instanceof Error ? persistError.message : "No se pudo guardar el envío.");
    }
  };

  return {
    repository,
    workspace,
    loading,
    error,
    setError,
    reloadSource: repository.source,
    setResponses: persistResponses,
    setEvidence,
    setDocumentRequirement,
    setReviews: persistReviews,
    setSubmission: persistSubmission,
  };
}
