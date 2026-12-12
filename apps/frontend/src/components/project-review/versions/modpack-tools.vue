<template>
	<template v-if="project?.project_types.includes('modpack')">
		<ModpackScanModal ref="scanModal" :project_id="project.id" />
		<TeleportOverflowMenu
			type="quiet"
			label="整合包工具"
			:options="actions"
			:icon-only="false"
			:circular="false"
			:disabled="isLoading || !!error || pending"
		>
			整合包工具
			<ChevronDownIcon aria-hidden="true" />
		</TeleportOverflowMenu>
	</template>
</template>

<script setup lang="ts">
import { ChevronDownIcon, FileArchiveIcon, FolderSearchIcon, ScanEyeIcon } from '@modrinth/assets'
import {
	injectLoadingState,
	injectModrinthClient,
	injectNotificationManager,
	TeleportOverflowMenu,
} from '@modrinth/ui'
import { computed, ref, useTemplateRef } from 'vue'

import ModpackScanModal from '~/components/ui/moderation/ModpackScanModal.vue'
import { injectProjectReviewPageContext } from '~/providers/project-review'
import { injectReviewSubmission } from '~/providers/project-review/review-submission'

const emit = defineEmits<{
	'scan-ai': [urls: string[]]
}>()
const { project, versions, versionsQuery, isLoading, error } = injectProjectReviewPageContext()
const { pending } = injectReviewSubmission()

const client = injectModrinthClient()
const { addNotification } = injectNotificationManager()
const loadingState = injectLoadingState()
const scanModal = useTemplateRef<InstanceType<typeof ModpackScanModal>>('scanModal')
const isCheckingModpackArchives = ref(false)

const c2paUrls = computed(() => [
	...new Set(versions.value.flatMap((version) => version.files.map((file) => file.url))),
])
const actions = computed(() => [
	{
		id: 'rescan-modpack',
		label: '重新扫描整合包',
		icon: FolderSearchIcon,
		tone: 'orange' as const,
		action: () => scanModal.value?.show(),
	},
	{
		id: 'check-modpack-archives',
		label: isCheckingModpackArchives.value ? '检查中……' : '检查整合包解压',
		icon: FileArchiveIcon,
		tone: 'orange' as const,
		disabled: isCheckingModpackArchives.value,
		action: checkModpackArchives,
	},
	{
		id: 'view-c2pa-info',
		label: '查看 C2PA 信息',
		icon: ScanEyeIcon,
		tone: 'orange' as const,
		disabled:
			versionsQuery.isPending.value || versionsQuery.isError.value || !c2paUrls.value.length,
		action: () => emit('scan-ai', c2paUrls.value),
	},
])

async function checkModpackArchives() {
	if (!project.value || isCheckingModpackArchives.value) return

	isCheckingModpackArchives.value = true
	const loadingToken = loadingState.begin()

	try {
		const versions = await client.labrinth.versions_v2.getProjectVersions(project.value.id)
		const filesByUrl = new Map(
			versions
				.flatMap((version) => version.files)
				.filter((file) => file.filename.toLowerCase().endsWith('.mrpack'))
				.map((file) => [file.url, file]),
		)
		const files = [...filesByUrl.values()]

		if (files.length === 0) {
			addNotification({
				title: '发生错误',
				text: '此项目未找到 .mrpack 文件。',
				type: 'error',
			})
			return
		}

		const { default: JSZip } = await import('jszip')
		const failures: { filename: string; error: string }[] = []

		for (const file of files) {
			try {
				const response = await fetch(file.url)
				if (!response.ok) {
					throw new Error(`下载失败（${response.status} ${response.statusText}）`)
				}

				await JSZip.loadAsync(await response.blob(), { checkCRC32: true })
			} catch (error) {
				failures.push({
					filename: file.filename,
					error: error instanceof Error ? error.message : String(error),
				})
			}
		}

		if (failures.length > 0) {
			addNotification({
				title: '部分整合包文件无法解压',
				text: failures.map((failure) => `${failure.filename}: ${failure.error}`).join('\n'),
				type: 'error',
			})
			return
		}

		addNotification({
			title: '成功',
			text:
				files.length === 1 ? '整合包文件可以解压。' : `全部 ${files.length} 个整合包文件均可解压。`,
			type: 'success',
		})
	} catch (error) {
		addNotification({
			title: '发生错误',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	} finally {
		isCheckingModpackArchives.value = false
		loadingState.end(loadingToken)
	}
}
</script>
