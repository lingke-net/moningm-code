<template>
	<div>
		<AiImageWarningModal ref="aiImageWarningModal" />
		<ConfirmLeaveModal ref="confirmLeaveModal" />
		<div class="universal-card">
			<div class="markdown-disclaimer">
				<h2>{{ formatMessage(messages.title) }}</h2>
				<span class="label__description">
					<IntlFormatted :message-id="messages.intro">
						<template #rules="{ children }">
							<NuxtLink class="text-link" target="_blank" to="/legal/rules"
								><component :is="() => children"
							/></NuxtLink>
						</template>
					</IntlFormatted>
				</span>
			</div>

			<div class="mb-4 flex flex-col gap-2.5 empty:hidden">
				<ProjectIssueCard target="modify_description" :field-action="descriptionIssueAction" />
				<ValidationMessage
					:check="descriptionValidation"
					:project-field="saved.description"
					:current-field="current.description"
				/>
				<ValidationMessage :check="saveValidation.forField('description')" />
			</div>

			<MarkdownEditor
				v-model="current.description"
				:disabled="saving || !hasPermission"
				:on-image-upload="onUploadHandler"
			/>
		</div>
		<UnsavedChangesPopup
			:original="saved"
			:modified="current"
			:saving="saving"
			:can-save="canSave"
			@reset="reset"
			@save="save"
		/>
	</div>
</template>

<script lang="ts" setup>
import {
	commonProjectSettingsMessages,
	ConfirmLeaveModal,
	defineMessages,
	injectNotificationManager,
	injectProjectPageContext,
	IntlFormatted,
	MarkdownEditor,
	UnsavedChangesPopup,
	usePageLeaveSafety,
	useSavable,
	useVIntl,
} from '@modrinth/ui'
import { isAdmin, TeamMemberPermission } from '@modrinth/utils'
import { computed, useTemplateRef } from 'vue'

import AiImageWarningModal from '~/components/ui/AiImageWarningModal.vue'
import ProjectIssueCard from '~/components/ui/project-issue-card/index.vue'
import ValidationMessage from '~/components/ValidationMessage.vue'
import { useImageUpload } from '~/composables/image-upload.ts'
import { useProjectIssueFieldAction } from '~/composables/project-issue-field-action'
import { useProjectNagMessages } from '~/composables/project-nag-validation'
import { useProjectSaveValidation } from '~/composables/project-save-validation'
import { fileDeclaresAi } from '~/helpers/c2pa'

const { projectV2: project, currentMember, patchProjectV3 } = injectProjectPageContext()
const { addNotification } = injectNotificationManager()
const { formatMessage } = useVIntl()
const messages = defineMessages({
	title: { id: 'project.settings.description.title', defaultMessage: '描述' },
	intro: {
		id: 'project.settings.description.intro',
		defaultMessage:
			'你可以在这里填写项目的详细描述。描述必须清晰、如实地说明项目的目的和功能。完整要求请参阅<rules>内容规则</rules>第 2.1 节。',
	},
	updated: { id: 'project.settings.description.updated', defaultMessage: '描述已更新' },
	updatedText: {
		id: 'project.settings.description.updated-text',
		defaultMessage: '你的描述已更新。',
	},
})
const aiImageWarningModal = useTemplateRef('aiImageWarningModal')

useProjectSettingsHeadTitle(commonProjectSettingsMessages.description)

const {
	saved,
	current,
	saving,
	hasChanges,
	reset,
	save: saveForm,
} = useSavable(
	() => ({ description: project.value.body }),
	async ({ description }) => {
		await patchProjectV3({ description }, true, true)
	},
)

const { confirmLeaveModal } = usePageLeaveSafety(hasChanges)

const isAdminUser = computed(() => isAdmin(currentMember.value?.user))
const hasPermission = computed(
	() =>
		isAdminUser.value ||
		(!!currentMember.value &&
			(currentMember.value.permissions & TeamMemberPermission.EDIT_BODY) ===
				TeamMemberPermission.EDIT_BODY),
)
const descriptionValidation = useProjectNagMessages('description', 'description')
const saveValidation = useProjectSaveValidation(() => current.value)
const canSave = computed(
	() =>
		hasPermission.value &&
		!saveValidation.messages.value.some((message) => message.severity === 'error'),
)

const descriptionIssueAction = useProjectIssueFieldAction({
	draft: () => ({ description: current.value.description }),
	canSave: () => canSave.value,
	saving,
	validation: saveValidation,
	save: async () => {
		const description = current.value.description
		if (description !== saved.value.description) {
			await patchProjectV3({ description }, true, true)
		}
	},
})

async function save() {
	if (!canSave.value || saving.value) return
	const submittedState = saveValidation.snapshot()
	try {
		await saveForm()
		saveValidation.clear()
		addNotification({
			title: formatMessage(messages.updated),
			text: formatMessage(messages.updatedText),
			type: 'success',
		})
	} catch (error) {
		saveValidation.capture(error, submittedState)
	}
}

async function onUploadHandler(file: File) {
	if (await fileDeclaresAi(file)) {
		aiImageWarningModal.value?.show()
		return
	}
	const response = await useImageUpload(file, {
		context: 'project',
		projectID: project.value.id,
	})

	return response.url
}
</script>

<style scoped>
.markdown-disclaimer {
	margin-block: 1rem;
}
</style>
