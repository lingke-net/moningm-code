<script setup lang="ts">
import {
	ChevronDownIcon,
	ChevronRightIcon,
	DownloadIcon,
	PlusIcon,
	SearchIcon,
	TrashIcon,
} from '@modrinth/assets'
import {
	Button,
	ConfirmLeaveModal,
	IconButton,
	Input,
	type SortDirection,
	Table,
	type TableColumn,
	UnsavedChangesPopup,
	usePageLeaveSafety,
} from '@modrinth/ui'
import { computed, ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

import ArchiveModal from './components/ArchiveModal.vue'
import BulkImportModal from './components/BulkImportModal.vue'
import JsonEditor from './components/JsonEditor.vue'
import { type ArchiveDraft, fromDraft } from './types'
import { useArchiveEditor } from './use-archive-editor'

const {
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
} = useArchiveEditor()
const t = useAdminChinese()
const { confirmLeaveModal } = usePageLeaveSafety(hasChanges)
const archiveModal = ref<InstanceType<typeof ArchiveModal>>()
const bulkModal = ref<InstanceType<typeof BulkImportModal>>()
const expandedIds = ref<string[]>([])
const search = ref('')
const sortColumn = ref<string | undefined>('name')
const sortDirection = ref<SortDirection>('asc')
const columns: TableColumn[] = [
	{ key: 'expand', width: '48px' },
	{ key: 'name', label: t('copyright-archives.project-name', '项目名称'), enableSorting: true },
	{ key: 'source', label: t('copyright-archives.source-type', '来源 / 类型'), width: '20%' },
	{
		key: 'license',
		label: t('copyright-archives.license', '许可协议'),
		width: '16%',
		enableSorting: true,
	},
	{
		key: 'fileCount',
		label: t('copyright-archives.files', '文件数'),
		width: '10%',
		enableSorting: true,
	},
	{ key: 'delete', width: '64px', align: 'right' },
]
const projectTypeNames: Record<string, string> = {
	mod: '模组',
	modpack: '整合包',
	plugin: '插件',
	resourcepack: '资源包',
	shader: '光影包',
	datapack: '数据包',
}
const rows = computed(() => {
	const query = search.value.trim().toLowerCase()
	return archives.value
		.map((archive) => ({
			...archive,
			fileCount: archive.files?.length ?? null,
			source: archive.modrinth_metadata
				? t('copyright-archives.project-source', 'Modrinth / {type}', {
						type:
							projectTypeNames[archive.modrinth_metadata.project_type] ??
							archive.modrinth_metadata.project_type,
					})
				: archive.minecraftJson.trim()
					? t('copyright-archives.minecraft-source', 'Minecraft')
					: t('copyright-archives.other-source', '其他'),
			expand: '',
			delete: '',
		}))
		.filter((archive) => !query || JSON.stringify(archive).toLowerCase().includes(query))
		.sort((a, b) => {
			const direction = sortDirection.value === 'asc' ? 1 : -1
			if (sortColumn.value === 'fileCount')
				return ((a.fileCount ?? -1) - (b.fileCount ?? -1)) * direction
			const key = sortColumn.value === 'license' ? 'license' : 'name'
			return a[key].localeCompare(b[key], 'zh-CN') * direction
		})
})
function toggleArchive(archive: ArchiveDraft) {
	if (busy.value) return
	if (expandedIds.value.includes(archive.id)) {
		expandedIds.value = expandedIds.value.filter((id) => id !== archive.id)
	} else {
		if (archiveJson.value[archive.id] === undefined) {
			const saved = archives.value.find((record) => record.id === archive.id)
			if (!saved) return
			archiveJson.value[archive.id] = JSON.stringify(fromDraft(saved), null, '\t')
		}
		expandedIds.value.push(archive.id)
	}
}
function closeEditor(id: string) {
	expandedIds.value = expandedIds.value.filter((expandedId) => expandedId !== id)
	Reflect.deleteProperty(archiveJson.value, id)
}
function deleteArchive(id: string) {
	if (busy.value) return
	remove(id)
	closeEditor(id)
}
async function saveAll() {
	await save()
	const invalidIds = Object.keys(validationErrors.value)
	if (invalidIds.length) {
		search.value = ''
		expandedIds.value = [...new Set([...expandedIds.value, ...invalidIds])]
	}
}
function resetAll() {
	reset()
	expandedIds.value = expandedIds.value.filter((id) =>
		archives.value.some((archive) => archive.id === id),
	)
}
function createArchive() {
	archiveModal.value?.show()
}
</script>

<template>
	<div class="flex flex-col gap-4">
		<ConfirmLeaveModal ref="confirmLeaveModal" />
		<ArchiveModal ref="archiveModal" :persist="upsert" :saving="saving" />
		<BulkImportModal
			ref="bulkModal"
			:existing-ids="archives.map((archive) => archive.id)"
			:persist="upsert"
			:saving="saving"
		/>
		<div class="flex flex-wrap items-center justify-between gap-4">
			<h2 class="m-0 text-2xl font-semibold">{{ t('copyright-archives.title', '版权档案') }}</h2>
			<div class="flex flex-wrap items-center gap-2">
				<Input
					v-model="search"
					:icon="SearchIcon"
					type="search"
					:placeholder="t('copyright-archives.search', '搜索档案信息…')"
					clearable
					wrapper-class="w-full sm:w-72"
				/>
				<Button type="outlined" :disabled="busy" @click="bulkModal?.show()">
					<DownloadIcon aria-hidden="true" />{{ t('copyright-archives.bulk-import', '批量导入') }}
				</Button>
				<Button type="colored" color="brand" :disabled="busy" @click="createArchive"
					><PlusIcon />{{ t('copyright-archives.create', '新建档案') }}</Button
				>
			</div>
		</div>

		<div v-if="loadError" role="alert" class="flex flex-col items-start gap-2">
			<p class="m-0 text-red">
				{{ t('copyright-archives.load-description', '无法加载档案，请重试。') }}
			</p>
			<Button type="outlined" @click="load">{{ t('copyright-archives.retry', '重试') }}</Button>
		</div>
		<template v-else>
			<Table
				v-model:sort-column="sortColumn"
				v-model:sort-direction="sortDirection"
				:columns="columns"
				:data="rows"
				row-key="id"
				table-min-width="800px"
				:row-clickable="!busy"
				:row-below-visible="(row) => expandedIds.includes(row.id)"
				row-class="cursor-pointer hover:brightness-125"
				@row-click="toggleArchive"
			>
				<template #cell-expand="{ row }">
					<ChevronDownIcon v-if="expandedIds.includes(row.id)" class="size-5" aria-hidden="true" />
					<ChevronRightIcon v-else class="size-5" aria-hidden="true" />
				</template>
				<template #cell-name="{ row }">
					<div class="flex flex-col gap-1 py-3 pr-3">
						<button
							type="button"
							class="line-clamp-2 cursor-pointer border-0 bg-transparent p-0 text-left font-medium text-primary"
							:aria-expanded="expandedIds.includes(row.id)"
							:aria-controls="`archive-json-${row.id}`"
							:disabled="busy"
						>
							{{ row.name || t('copyright-archives.untitled', '未命名档案') }}
						</button>
					</div>
				</template>
				<template #cell-source="{ row }"
					><span class="break-words pr-2">{{ row.source }}</span></template
				>
				<template #cell-license="{ row }"
					><span class="break-words pr-2">{{ row.license || '—' }}</span></template
				>
				<template #cell-fileCount="{ row }">
					<span>{{ row.fileCount ?? t('copyright-archives.unavailable', '不可用') }}</span>
				</template>
				<template #cell-delete="{ row }">
					<div class="flex justify-end" data-no-row-click>
						<IconButton
							type="outlined"
							:disabled="busy"
							class="[&:enabled:hover>svg]:!text-red"
							:label="t('copyright-archives.delete', '删除 {name}', { name: row.name })"
							@click="deleteArchive(row.id)"
						>
							<TrashIcon class="transition-colors duration-150 ease-out" aria-hidden="true" />
						</IconButton>
					</div>
				</template>
				<template #row-below="{ row }">
					<div :id="`archive-json-${row.id}`" class="cursor-auto p-3 pt-1.5" data-no-row-click>
						<div class="flex flex-col gap-3">
							<JsonEditor
								v-model="archiveJson[row.id]"
								:label="t('copyright-archives.json-label', '{name} JSON', { name: row.name })"
								:disabled="saving"
								:error="!!validationErrors[row.id]"
							/>
						</div>
					</div>
				</template>
				<template #empty-state>
					<div class="flex h-64 items-center justify-center text-secondary">
						{{
							loading
								? t('copyright-archives.loading', '正在加载档案…')
								: search.trim()
									? t('copyright-archives.no-matches', '没有符合条件的档案。')
									: t('copyright-archives.empty', '暂无档案。新建档案或导入 JSON 以添加项目档案。')
						}}
					</div>
				</template>
			</Table>
		</template>
		<UnsavedChangesPopup
			:original="{ archives: originalSnapshot }"
			:modified="{ archives: currentSnapshot }"
			:saving="saving"
			:can-save="!busy"
			:save-label="t('copyright-archives.save', '保存')"
			@save="saveAll"
			@reset="resetAll"
		/>
	</div>
</template>
