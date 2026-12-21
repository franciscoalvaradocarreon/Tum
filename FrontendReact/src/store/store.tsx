import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  BootstrapResponse,
  Issue,
  IssueDraft,
  IssueLinkType,
  IssuePatch,
  ProjectRole,
  Status,
  WorkspaceData,
} from '../types'
import { ApiError, api, clearSession, getToken, setSession } from '../lib/api'
import { useToast } from '../components/ui'

export type AuthAttempt =
  | { ok: true; mfaToken?: string }
  | { ok: false; message: string }

interface StoreActions {
  setProject: (projectId: string) => void
  createIssue: (projectId: string, draft: IssueDraft) => Promise<string | null>
  updateIssue: (issue: Issue, patch: IssuePatch) => Promise<boolean>
  moveIssue: (id: string, sprintId: string | null, status?: Status, columnId?: string) => Promise<boolean>
  undoIssueMove: (id: string) => Promise<boolean>
  planProject: (projectId: string, mode: 'today' | 'compact') => Promise<boolean>
  redoIssueMove: (id: string) => Promise<boolean>
  rankIssue: (id: string, beforeId: string | null) => Promise<boolean>
  cloneIssue: (id: string) => Promise<string | null>
  addIssueLink: (issueId: string, targetId: string, type: IssueLinkType) => Promise<boolean>
  removeIssueLink: (issueId: string, linkId: string) => Promise<boolean>
  watchIssue: (issueId: string, watching: boolean) => Promise<boolean>
  readNotification: (id: string) => Promise<boolean>
  readAllNotifications: () => Promise<boolean>
  archiveNotification: (id: string) => Promise<boolean>
  archiveAllNotifications: () => Promise<boolean>
  addComment: (id: string, body: string) => Promise<string | null>
  updateComment: (issueId: string, commentId: string, body: string) => Promise<boolean>
  deleteComment: (issueId: string, commentId: string) => Promise<boolean>
  deleteIssue: (id: string) => Promise<boolean>
  createSprint: (projectId: string, activate?: boolean) => Promise<boolean>
  startSprint: (id: string) => Promise<boolean>
  deleteSprint: (id: string) => Promise<boolean>
  updateSprintTheme: (id: string, theme: string) => Promise<boolean>
  completeSprint: (id: string) => Promise<boolean>
  createProject: (input: {
    key: string
    name: string
    description: string
    leadId: string | null
    boardType: 'scrum' | 'kanban'
    privateProject: boolean
  }) => Promise<boolean>
  updateProject: (
    projectId: string,
    input: { name: string; description: string; leadId: string | null; boardType: 'scrum' | 'kanban'; privateProject: boolean },
  ) => Promise<boolean>
  createProjectStatus: (
    projectId: string,
    input: { name: string; legacyStatus: Status; wipLimit: number | null },
  ) => Promise<boolean>
  updateProjectStatus: (
    projectId: string,
    statusId: string,
    input: { name: string; legacyStatus: Status; wipLimit: number | null },
  ) => Promise<boolean>
  reorderProjectStatuses: (projectId: string, ids: string[]) => Promise<boolean>
  deleteProjectStatus: (projectId: string, statusId: string) => Promise<boolean>
  createVersion: (
    projectId: string,
    input: {
      name: string
      description: string
      startDate: string | null
      releaseDate: string | null
      released: boolean
    },
  ) => Promise<boolean>
  updateVersion: (
    projectId: string,
    versionId: string,
    input: {
      name: string
      description: string
      startDate: string | null
      releaseDate: string | null
      released: boolean
    },
  ) => Promise<boolean>
  deleteVersion: (projectId: string, versionId: string) => Promise<boolean>
  createComponent: (projectId: string, input: { name: string; description: string }) => Promise<boolean>
  updateComponent: (
    projectId: string,
    componentId: string,
    input: { name: string; description: string },
  ) => Promise<boolean>
  deleteComponent: (projectId: string, componentId: string) => Promise<boolean>
  updateTransitions: (
    projectId: string,
    transitions: Array<{ fromStatusId: string; toStatusId: string }>,
  ) => Promise<boolean>
  createIssueType: (projectId: string, input: { name: string; baseType: string }) => Promise<boolean>
  updateIssueType: (
    projectId: string,
    typeId: string,
    input: { name: string; baseType: string },
  ) => Promise<boolean>
  deleteIssueType: (projectId: string, typeId: string) => Promise<boolean>
  archiveProject: (projectId: string) => Promise<boolean>
  unarchiveProject: (projectId: string) => Promise<boolean>
  addProjectMember: (projectId: string, userId: string, role: ProjectRole) => Promise<boolean>
  updateProjectMember: (projectId: string, userId: string, role: ProjectRole) => Promise<boolean>
  removeProjectMember: (projectId: string, userId: string) => Promise<boolean>
  refresh: () => Promise<void>
  switchWorkspace: (workspaceId: string) => Promise<boolean>
  createWorkspace: (name: string) => Promise<boolean>
  renameWorkspace: (name: string) => Promise<boolean>
  deleteWorkspace: () => Promise<boolean>
  removeWorkspaceMember: (userId: string) => Promise<boolean>
}

interface StoreValue {
  data: WorkspaceData | null
  loading: boolean
  bootError: string | null
  actions: StoreActions
  signIn: (email: string, password: string) => Promise<AuthAttempt>
  signUp: (name: string, email: string, password: string) => Promise<AuthAttempt>
  completeMfa: (mfaToken: string, code: string) => Promise<AuthAttempt>
  signOut: () => void
}

const StoreContext = createContext<StoreValue | null>(null)
const PROJECT_KEY = 'tum.project'

function applySnapshot(snapshot: BootstrapResponse, previous?: WorkspaceData | null): WorkspaceData {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(PROJECT_KEY)
  } catch {
    stored = null
  }
  const preferred = previous?.currentProjectId ?? stored
  const selectable = snapshot.projects.filter((project) => !project.archived)
  const currentProjectId = selectable.some((project) => project.id === preferred)
    ? preferred!
    : selectable[0]?.id ?? snapshot.projects[0]?.id ?? ''

  return {
    ...snapshot,
    currentUserId: snapshot.user.id,
    currentUserEmail: snapshot.user.email,
    currentProjectId,
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const notify = useToast()
  const [data, setData] = useState<WorkspaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [bootError, setBootError] = useState<string | null>(null)
  const dataRef = useRef<WorkspaceData | null>(null)
  const pending = useRef(0)

  const commit = useCallback((snapshot: BootstrapResponse) => {
    const next = applySnapshot(snapshot, dataRef.current)
    dataRef.current = next
    setData(next)
    try {
      localStorage.setItem(PROJECT_KEY, next.currentProjectId)
    } catch {
      // La selecciÃ³n de proyecto es una preferencia, no un requisito.
    }
  }, [])

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          clearSession()
          dataRef.current = null
          setData(null)
          return
        }
        notify(error.message)
        return
      }
      notify('No se pudo conectar con el servidor.')
    },
    [notify],
  )

  const run = useCallback(
    async <T,>(operation: () => Promise<T>): Promise<T | null> => {
      pending.current += 1
      try {
        return await operation()
      } catch (error) {
        handleError(error)
        return null
      } finally {
        pending.current -= 1
      }
    },
    [handleError],
  )

  useEffect(() => {
    let cancelled = false
    const token = getToken()
    if (!token) {
      setLoading(false)
      return
    }

    api
      .bootstrap()
      .then((snapshot) => {
        if (!cancelled) {
          commit(snapshot)
          setBootError(null)
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 401) {
          clearSession()
        } else {
          setBootError('No se pudo cargar el espacio de trabajo.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [commit])

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthAttempt> => {
      try {
        const result = await api.login(email, password)
        if (result.mfaRequired && result.mfaToken) {
          return { ok: true, mfaToken: result.mfaToken }
        }
        setSession(result.token, result.refreshToken)
        commit(result.data)
        setBootError(null)
        return { ok: true }
      } catch (error) {
        if (error instanceof ApiError) return { ok: false, message: error.message }
        return { ok: false, message: 'No se pudo conectar con el servidor.' }
      }
    },
    [commit],
  )

  const completeMfa = useCallback(
    async (mfaToken: string, code: string): Promise<AuthAttempt> => {
      try {
        const result = await api.mfaLogin(mfaToken, code)
        setSession(result.token, result.refreshToken)
        commit(result.data)
        setBootError(null)
        return { ok: true }
      } catch (error) {
        if (error instanceof ApiError) return { ok: false, message: error.message }
        return { ok: false, message: 'No se pudo conectar con el servidor.' }
      }
    },
    [commit],
  )

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<AuthAttempt> => {
      try {
        const result = await api.register(name, email, password)
        setSession(result.token, result.refreshToken)
        commit(result.data)
        setBootError(null)
        return { ok: true }
      } catch (error) {
        if (error instanceof ApiError) return { ok: false, message: error.message }
        return { ok: false, message: 'No se pudo conectar con el servidor.' }
      }
    },
    [commit],
  )

  const signOut = useCallback(() => {
    void api.logout().catch(() => undefined)
    try {
      const channel = new BroadcastChannel('tum-session')
      channel.postMessage('logout')
      channel.close()
    } catch {
      // Navegadores sin BroadcastChannel.
    }
    try {
      localStorage.setItem('tum.logout', String(Date.now()))
    } catch {
      // Sin almacenamiento compartido; el servidor revoca igualmente.
    }
    clearSession()
    dataRef.current = null
    setData(null)
    setBootError(null)
  }, [])

  useEffect(() => {
    let channel: BroadcastChannel | null = null
    const expire = () => {
      clearSession()
      dataRef.current = null
      setData(null)
      setBootError(null)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'tum.logout') expire()
    }
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel('tum-session')
      channel.onmessage = (event) => {
        if (event.data === 'logout') expire()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      channel?.close()
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const switchWorkspace = useCallback(async (workspaceId: string) => {
    try {
      const result = await api.switchWorkspace(workspaceId)
      setSession(result.token, result.refreshToken)
      commit(result.data)
      return true
    } catch {
      return false
    }
  }, [commit])

  const createWorkspace = useCallback(async (name: string) => {
    try {
      const result = await api.createWorkspace(name)
      setSession(result.token, result.refreshToken)
      commit(result.data)
      return true
    } catch {
      return false
    }
  }, [commit])

  const renameWorkspace = useCallback(async (name: string) => {
    if (!dataRef.current) return false
    try {
      const result = await api.renameWorkspace(dataRef.current.workspace.id, name)
      commit(result)
      return true
    } catch {
      return false
    }
  }, [commit])

  const deleteWorkspace = useCallback(async () => {
    if (!dataRef.current) return false
    try {
      const result = await api.deleteWorkspace(dataRef.current.workspace.id)
      setSession(result.token, result.refreshToken)
      commit(result.data)
      return true
    } catch {
      return false
    }
  }, [commit])

  const removeWorkspaceMember = useCallback(async (userId: string) => {
    if (!dataRef.current) return false
    try {
      const result = await api.removeWorkspaceMember(dataRef.current.workspace.id, userId)
      commit(result)
      return true
    } catch {
      return false
    }
  }, [commit])

  const setProject = useCallback((projectId: string) => {
    setData((current) => {
      if (!current) return current
      const next = { ...current, currentProjectId: projectId }
      dataRef.current = next
      try {
        localStorage.setItem(PROJECT_KEY, projectId)
      } catch {
        // Ignorar almacenamiento bloqueado.
      }
      return next
    })
  }, [])

  const createIssue = useCallback(
    async (projectId: string, draft: IssueDraft): Promise<string | null> => {
      const result = await run(() => api.createIssue(projectId, draft))
      if (!result) return null
      commit(result.data)
      return result.issueKey
    },
    [run, commit],
  )

  const updateIssue = useCallback(
    async (issue: Issue, patch: IssuePatch): Promise<boolean> => {
      const result = await run(() => api.updateIssue(issue, patch))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const moveIssue = useCallback(
    async (id: string, sprintId: string | null, status?: Status, columnId?: string): Promise<boolean> => {
      const result = await run(() => api.moveIssue(id, sprintId, status, columnId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const undoIssueMove = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.undoIssueMove(id))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const planProject = useCallback(
    async (projectId: string, mode: 'today' | 'compact'): Promise<boolean> => {
      const result = await run(() => api.planProject(projectId, mode))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const redoIssueMove = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.redoIssueMove(id))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const rankIssue = useCallback(
    async (id: string, beforeId: string | null): Promise<boolean> => {
      const result = await run(() => api.rankIssue(id, beforeId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const cloneIssue = useCallback(
    async (id: string): Promise<string | null> => {
      const result = await run(() => api.cloneIssue(id))
      if (!result) return null
      commit(result.data)
      return result.issueKey
    },
    [run, commit],
  )

  const addIssueLink = useCallback(
    async (issueId: string, targetId: string, type: IssueLinkType): Promise<boolean> => {
      const result = await run(() => api.addIssueLink(issueId, targetId, type))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const removeIssueLink = useCallback(
    async (issueId: string, linkId: string): Promise<boolean> => {
      const result = await run(() => api.removeIssueLink(issueId, linkId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const watchIssue = useCallback(
    async (issueId: string, watching: boolean): Promise<boolean> => {
      const result = await run(() =>
        watching ? api.unwatchIssue(issueId) : api.watchIssue(issueId),
      )
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const readNotification = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.readNotification(id))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const readAllNotifications = useCallback(async (): Promise<boolean> => {
    const result = await run(() => api.readAllNotifications())
    if (!result) return false
    commit(result)
    return true
  }, [run, commit])

  const archiveNotification = useCallback(async (id: string): Promise<boolean> => {
    const result = await run(() => api.archiveNotification(id))
    if (!result) return false
    commit(result)
    return true
  }, [run, commit])

  const archiveAllNotifications = useCallback(async (): Promise<boolean> => {
    const result = await run(() => api.archiveAllNotifications())
    if (!result) return false
    commit(result)
    return true
  }, [run, commit])

  const addComment = useCallback(
    async (id: string, body: string): Promise<string | null> => {
      const result = await run(() => api.addComment(id, body))
      if (!result) return null
      commit(result.data)
      return result.commentId
    },
    [run, commit],
  )

  const updateComment = useCallback(
    async (issueId: string, commentId: string, body: string): Promise<boolean> => {
      const result = await run(() => api.updateComment(issueId, commentId, body))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteComment = useCallback(
    async (issueId: string, commentId: string): Promise<boolean> => {
      const result = await run(() => api.deleteComment(issueId, commentId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteIssue = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.deleteIssue(id))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const createSprint = useCallback(
    async (projectId: string, activate = false): Promise<boolean> => {
      const result = await run(() => api.createSprint(projectId, activate))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const startSprint = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.startSprint(id))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteSprint = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.deleteSprint(id).then(() => api.bootstrap()))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateSprintTheme = useCallback(
    async (id: string, theme: string): Promise<boolean> => {
      const result = await run(() => api.updateSprintTheme(id, theme))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const completeSprint = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await run(() => api.completeSprint(id))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const addProjectMember = useCallback(
    async (projectId: string, userId: string, role: ProjectRole): Promise<boolean> => {
      const result = await run(() => api.addProjectMember(projectId, userId, role))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const createProject = useCallback(
    async (input: {
      key: string
      name: string
      description: string
      leadId: string | null
      boardType: 'scrum' | 'kanban'
      privateProject: boolean
    }): Promise<boolean> => {
      const result = await run(() => api.createProject(input))
      if (!result) return false
      commit(result)
      const created = result.projects.find(
        (project) => project.key === input.key.trim().toUpperCase(),
      )
      if (created) setProject(created.id)
      return true
    },
    [run, commit, setProject],
  )

  const updateProject = useCallback(
    async (
      projectId: string,
      input: { name: string; description: string; leadId: string | null; boardType: 'scrum' | 'kanban'; privateProject: boolean },
    ): Promise<boolean> => {
      const result = await run(() => api.updateProject(projectId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const createProjectStatus = useCallback(
    async (
      projectId: string,
      input: { name: string; legacyStatus: Status; wipLimit: number | null },
    ): Promise<boolean> => {
      const result = await run(() => api.createProjectStatus(projectId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateProjectStatus = useCallback(
    async (
      projectId: string,
      statusId: string,
      input: { name: string; legacyStatus: Status; wipLimit: number | null },
    ): Promise<boolean> => {
      const result = await run(() => api.updateProjectStatus(projectId, statusId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const reorderProjectStatuses = useCallback(
    async (projectId: string, ids: string[]): Promise<boolean> => {
      const result = await run(() => api.reorderProjectStatuses(projectId, ids))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteProjectStatus = useCallback(
    async (projectId: string, statusId: string): Promise<boolean> => {
      const result = await run(() => api.deleteProjectStatus(projectId, statusId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const createVersion = useCallback(
    async (
      projectId: string,
      input: {
        name: string
        description: string
        startDate: string | null
        releaseDate: string | null
        released: boolean
      },
    ): Promise<boolean> => {
      const result = await run(() => api.createVersion(projectId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateVersion = useCallback(
    async (
      projectId: string,
      versionId: string,
      input: {
        name: string
        description: string
        startDate: string | null
        releaseDate: string | null
        released: boolean
      },
    ): Promise<boolean> => {
      const result = await run(() => api.updateVersion(projectId, versionId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteVersion = useCallback(
    async (projectId: string, versionId: string): Promise<boolean> => {
      const result = await run(() => api.deleteVersion(projectId, versionId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const createComponent = useCallback(
    async (projectId: string, input: { name: string; description: string }): Promise<boolean> => {
      const result = await run(() => api.createComponent(projectId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateComponent = useCallback(
    async (
      projectId: string,
      componentId: string,
      input: { name: string; description: string },
    ): Promise<boolean> => {
      const result = await run(() => api.updateComponent(projectId, componentId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteComponent = useCallback(
    async (projectId: string, componentId: string): Promise<boolean> => {
      const result = await run(() => api.deleteComponent(projectId, componentId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateTransitions = useCallback(
    async (
      projectId: string,
      transitions: Array<{ fromStatusId: string; toStatusId: string }>,
    ): Promise<boolean> => {
      const result = await run(() => api.updateTransitions(projectId, transitions))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const createIssueType = useCallback(
    async (projectId: string, input: { name: string; baseType: string }): Promise<boolean> => {
      const result = await run(() => api.createIssueType(projectId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateIssueType = useCallback(
    async (
      projectId: string,
      typeId: string,
      input: { name: string; baseType: string },
    ): Promise<boolean> => {
      const result = await run(() => api.updateIssueType(projectId, typeId, input))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const deleteIssueType = useCallback(
    async (projectId: string, typeId: string): Promise<boolean> => {
      const result = await run(() => api.deleteIssueType(projectId, typeId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const archiveProject = useCallback(
    async (projectId: string): Promise<boolean> => {
      const result = await run(() => api.archiveProject(projectId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const unarchiveProject = useCallback(
    async (projectId: string): Promise<boolean> => {
      const result = await run(() => api.unarchiveProject(projectId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const updateProjectMember = useCallback(
    async (projectId: string, userId: string, role: ProjectRole): Promise<boolean> => {
      const result = await run(() => api.updateProjectMember(projectId, userId, role))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const removeProjectMember = useCallback(
    async (projectId: string, userId: string): Promise<boolean> => {
      const result = await run(() => api.removeProjectMember(projectId, userId))
      if (!result) return false
      commit(result)
      return true
    },
    [run, commit],
  )

  const refresh = useCallback(async () => {
    const result = await run(() => api.bootstrap())
    if (result) {
      commit(result)
      setBootError(null)
    }
  }, [run, commit])

  const refreshSilently = useCallback(() => {
    api
      .bootstrap()
      .then((snapshot) => commit(snapshot))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          clearSession()
          dataRef.current = null
          setData(null)
        }
      })
  }, [commit])

  const refreshFromStream = useCallback(() => {
    const tick = () => {
      if (pending.current > 0) {
        window.setTimeout(tick, 250)
        return
      }
      refreshSilently()
    }
    tick()
  }, [refreshSilently])

  const hasData = data !== null

  useEffect(() => {
    if (!hasData) return
    const interval = window.setInterval(() => {
      if (document.hidden || pending.current > 0) return
      refreshSilently()
    }, 20_000)
    return () => window.clearInterval(interval)
  }, [hasData, refreshSilently])

  useEffect(() => {
    if (!hasData) return
    let closed = false
    let source: EventSource | null = null
    let retry: number | undefined

    const connect = async () => {
      try {
        const { ticket } = await api.createEventTicket()
        if (closed) return
        source = new EventSource(api.eventUrl(ticket))
        source.addEventListener('refresh', refreshFromStream)
        source.onerror = () => {
          source?.close()
          source = null
          if (!closed) retry = window.setTimeout(() => void connect(), 3000)
        }
      } catch {
        if (!closed) retry = window.setTimeout(() => void connect(), 5000)
      }
    }

    void connect()

    return () => {
      closed = true
      if (source) {
        source.removeEventListener('refresh', refreshFromStream)
        source.close()
      }
      if (retry) window.clearTimeout(retry)
    }
  }, [hasData, refreshFromStream])

  const actions = useMemo<StoreActions>(
    () => ({
      setProject,
      createIssue,
      updateIssue,
      moveIssue,
      undoIssueMove,
      planProject,
      redoIssueMove,
      rankIssue,
      cloneIssue,
      addIssueLink,
      removeIssueLink,
      watchIssue,
      readNotification,
      readAllNotifications,
      archiveNotification,
      archiveAllNotifications,
      addComment,
      updateComment,
      deleteComment,
      deleteIssue,
      createSprint,
      startSprint,
      deleteSprint,
      updateSprintTheme,
      completeSprint,
      createProject,
      updateProject,
      createProjectStatus,
      updateProjectStatus,
      reorderProjectStatuses,
      deleteProjectStatus,
      createVersion,
      updateVersion,
      deleteVersion,
      createComponent,
      updateComponent,
      deleteComponent,
      updateTransitions,
      createIssueType,
      updateIssueType,
      deleteIssueType,
      archiveProject,
      unarchiveProject,
      addProjectMember,
      updateProjectMember,
      removeProjectMember,
      refresh,
      switchWorkspace,
      createWorkspace,
      renameWorkspace,
      deleteWorkspace,
      removeWorkspaceMember,
    }),
    [
      setProject,
      createIssue,
      updateIssue,
      moveIssue,
      rankIssue,
      cloneIssue,
      addIssueLink,
      removeIssueLink,
      watchIssue,
      readNotification,
      readAllNotifications,
      archiveNotification,
      archiveAllNotifications,
      addComment,
      updateComment,
      deleteComment,
      deleteIssue,
      createSprint,
      startSprint,
      deleteSprint,
      updateSprintTheme,
      completeSprint,
      createProject,
      updateProject,
      createProjectStatus,
      updateProjectStatus,
      reorderProjectStatuses,
      deleteProjectStatus,
      createVersion,
      updateVersion,
      deleteVersion,
      createComponent,
      updateComponent,
      deleteComponent,
      updateTransitions,
      createIssueType,
      updateIssueType,
      deleteIssueType,
      archiveProject,
      unarchiveProject,
      addProjectMember,
      updateProjectMember,
      removeProjectMember,
      refresh,
      switchWorkspace,
      createWorkspace,
      renameWorkspace,
      deleteWorkspace,
      removeWorkspaceMember,
    ],
  )

  const value = useMemo<StoreValue>(
    () => ({
      data,
      loading,
      bootError,
      actions,
      signIn,
      signUp,
      completeMfa,
      signOut,
    }),
    [data, loading, bootError, actions, signIn, signUp, completeMfa, signOut],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore debe usarse dentro de StoreProvider')
  return value
}

export function useWorkspace() {
  const store = useStore()
  if (!store.data) throw new Error('No hay un espacio de trabajo cargado')
  return { ...store, data: store.data }
}

