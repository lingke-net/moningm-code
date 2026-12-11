import type { Labrinth } from '@modrinth/api-client'
import { injectModrinthClient, injectNotificationManager } from '@modrinth/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

import {
	type ArchiveDraft,
	type ArchiveInput,
	type CopyrightProjectArchive,
	fromDraft,
	toDraft,
} from './types'
import { validateArchive } from './validation'

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value))
}

export function useArchiveEditor() {
	const { addNotification } = injectNotificationManager()
	const t = useAdminChinese()
	const saved = ref<ArchiveDraft[]>([])
	const archives = ref<ArchiveDraft[]>([])
	const archiveJson = ref<Record<string, string>>({})
	const validationErrors = ref<Record<string, string>>({})
	const originalSnapshot = computed(() =>
		saved.value.map((archive) => JSON.stringify(fromDraft(archive), null, '\t')),
	)
	const currentSnapshot = computed(() =>
		archives.value.map(
			(archive) => archiveJson.value[archive.id] ?? JSON.stringify(fromDraft(archive), null, '\t'),
		),
	)
	const hasChanges = computed(
		() => JSON.stringify(originalSnapshot.value) !== JSON.stringify(currentSnapshot.value),
	)

	const client = injectModrinthClient()
	const api = client.labrinth.copyright_archives_internal
	const queryClient = useQueryClient()
	const queryKey = ['copyright-archives', 'list'] as const
	const {
		data,
		isFetching: loading,
		error: queryError,
		refetch: load,
	} = useQuery({
		queryKey,
		enabled: import.meta.client,
		refetchOnWindowFocus: false,
		queryFn: async () => {
			const records: CopyrightProjectArchive[] = []
			const limit = 100
			for (let offset = 0; ; offset += limit) {
				const page = await api.list({ limit, offset })
				records.push(...page)
				if (page.length < limit) return records
			}
		},
	})
	const loadError = computed(() => queryError.value?.message ?? '')
	watch(
		queryError,
		(error) => {
			if (error)
				addNotification({
					title: t('copyright-archives.load-error', '加载版权档案失败'),
					text: error.message,
					type: 'error',
				})
		},
		{ immediate: true },
	)
	const { mutateAsync: persist, isPending: saving } = useMutation({
		mutationFn: async (operation: () => Promise<void>) => operation(),
		retry: false,
		onSuccess: () => {
			queryClient.setQueryData(queryKey, clone(saved.value.map(fromDraft)))
			void queryClient.invalidateQueries({ queryKey })
		},
	})
	const busy = computed(() => loading.value || saving.value || !!loadError.value)
	watch(
		data,
		(records) => {
			if (!records || hasChanges.value || saving.value) return
			saved.value = records.map(toDraft)
			reset()
		},
		{ immediate: true },
	)

	function accept(records: CopyrightProjectArchive[]) {
		for (const record of records) {
			const index = saved.value.findIndex((archive) => archive.id === record.id)
			if (index === -1) saved.value.push(toDraft(record))
			else saved.value[index] = toDraft(record)
		}
	}

	function reset() {
		if (saving.value) return
		archives.value = clone(saved.value)
		archiveJson.value = Object.fromEntries(
			archives.value.map((archive) => [archive.id, JSON.stringify(fromDraft(archive), null, '\t')]),
		)
		validationErrors.value = {}
	}

	async function save(): Promise<boolean> {
		if (busy.value || !hasChanges.value) return false
		validationErrors.value = {}
		const records: Labrinth.CopyrightArchives.Internal.Replace[] = []
		const originals = new Map(saved.value.map((archive) => [archive.id, fromDraft(archive)]))
		for (const archive of archives.value) {
			try {
				const value: unknown = JSON.parse(
					archiveJson.value[archive.id] ?? JSON.stringify(fromDraft(archive)),
				)
				if (JSON.stringify(value) === JSON.stringify(originals.get(archive.id))) continue
				const errors = validateArchive(value)
				if (!errors.length && (value as ArchiveInput).id !== archive.id)
					errors.push('归档 ID 不得修改。')
				if (errors.length) validationErrors.value[archive.id] = errors.join(' ')
				else {
					const record = fromDraft(
						toDraft(value as CopyrightProjectArchive),
					) as Labrinth.CopyrightArchives.Internal.Replace
					if (JSON.stringify(record) !== JSON.stringify(originals.get(archive.id)))
						records.push(record)
				}
			} catch {
				validationErrors.value[archive.id] = '请输入有效的单个归档 JSON 对象。'
			}
		}
		if (Object.keys(validationErrors.value).length) {
			addNotification({
				title: t('copyright-archives.save-error', '保存版权档案失败'),
				text: Object.entries(validationErrors.value)
					.map(([id, message]) => `Archive ${id}: ${message}`)
					.join('\n'),
				type: 'error',
			})
			return false
		}
		try {
			await persist(async () => {
				if (records.length) {
					await api.replace(records)
					accept(records)
				}
				const ids = new Set(archives.value.map((archive) => archive.id))
				const deleted = saved.value
					.filter((archive) => !ids.has(archive.id))
					.map((archive) => archive.id)
				if (deleted.length) {
					await api.delete(deleted)
					saved.value = saved.value.filter((archive) => ids.has(archive.id))
				}
			})
			reset()
			addNotification({ title: t('copyright-archives.saved', '版权档案已保存'), type: 'success' })
			return true
		} catch (error) {
			addNotification({
				title: t('copyright-archives.save-error', '保存版权档案失败'),
				text: error instanceof Error ? error.message : String(error),
				type: 'error',
			})
			return false
		}
	}

	async function upsert(entries: ArchiveInput[]): Promise<boolean> {
		if (busy.value) return false
		const errors = entries.flatMap(validateArchive)
		if (errors.length) {
			addNotification({
				title: t('copyright-archives.invalid', '版权档案无效'),
				text: errors.join(' '),
				type: 'error',
			})
			return false
		}
		const ids = new Set<string>()
		for (const entry of entries) {
			if (
				entry.id &&
				(ids.has(entry.id) || !saved.value.some((archive) => archive.id === entry.id))
			) {
				addNotification({
					title: t('copyright-archives.invalid', '版权档案无效'),
					text: t('copyright-archives.unknown-or-duplicate-id', '归档 ID“{id}”不存在或重复。', {
						id: entry.id,
					}),
					type: 'error',
				})
				return false
			}
			if (entry.id) ids.add(entry.id)
		}
		function apply(records: CopyrightProjectArchive[]) {
			accept(records)
			for (const record of records) {
				const archive = toDraft(record)
				const index = archives.value.findIndex((entry) => entry.id === record.id)
				if (index === -1) archives.value.push(archive)
				else archives.value[index] = archive
				archiveJson.value[record.id] = JSON.stringify(fromDraft(archive), null, '\t')
				Reflect.deleteProperty(validationErrors.value, record.id)
			}
		}
		const replacements = entries.filter(
			(entry): entry is Labrinth.CopyrightArchives.Internal.Replace => !!entry.id,
		)
		const additions = entries.filter((entry) => !entry.id)
		let replacementsSaved = false
		try {
			await persist(async () => {
				if (replacements.length) {
					await api.replace(replacements)
					replacementsSaved = true
					apply(replacements)
				}
				if (additions.length) {
					const newIds = await api.create(additions)
					apply(additions.map((entry, index) => ({ ...entry, id: newIds[index] })))
				}
			})
			addNotification({ title: t('copyright-archives.saved', '版权档案已保存'), type: 'success' })
			return true
		} catch (error) {
			const outcome =
				replacements.length && !replacementsSaved
					? t(
							'copyright-archives.replace-failed',
							'未保存任何归档。替换 {count} 个现有归档失败；未尝试创建 {newCount} 个新归档。',
							{ count: replacements.length, newCount: additions.length },
						)
					: t(
							'copyright-archives.create-failed',
							'已替换 {count} 个现有归档，但创建 {newCount} 个新归档失败。',
							{ count: replacements.length, newCount: additions.length },
						)
			addNotification({
				title: replacementsSaved
					? t('copyright-archives.partially-saved', '部分版权档案已保存')
					: t('copyright-archives.save-error', '保存版权档案失败'),
				text: `${outcome}\n${error instanceof Error ? error.message : String(error)}`,
				type: 'error',
			})
			return false
		}
	}

	function remove(id: string) {
		if (busy.value) return
		archives.value = archives.value.filter((archive) => archive.id !== id)
		archiveJson.value = Object.fromEntries(
			Object.entries(archiveJson.value).filter(([archiveId]) => archiveId !== id),
		)
		validationErrors.value = Object.fromEntries(
			Object.entries(validationErrors.value).filter(([archiveId]) => archiveId !== id),
		)
	}

	return {
		archives,
		archiveJson,
		validationErrors,
		loading,
		saving,
		busy,
		loadError,
		originalSnapshot,
		currentSnapshot,
		hasChanges,
		load,
		upsert,
		remove,
		save,
		reset,
	}
}
