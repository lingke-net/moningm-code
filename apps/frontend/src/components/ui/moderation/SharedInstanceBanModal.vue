<script setup lang="ts">
import { ConfirmLeaveModal } from '@modrinth/ui'
import { ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

const props = withDefaults(
	defineProps<{
		username: string
		subject: 'owner' | 'user'
		forceChinese?: boolean
	}>(),
	{ forceChinese: false },
)

const modal = ref<InstanceType<typeof ConfirmLeaveModal> | null>(null)
const t = useAdminChinese()

defineExpose({ prompt: () => modal.value?.prompt() })
</script>

<template>
	<ConfirmLeaveModal
		ref="modal"
		:title="
			props.forceChinese
				? t('shared-instances.ban-confirm-title', '封禁共享实例权限？')
				: 'Ban from shared instances?'
		"
		:header="
			props.forceChinese
				? t('shared-instances.ban-confirm-header', '封禁 {username} 的共享实例权限', {
						username: props.username,
					})
				: `Ban ${props.username} from shared instances`
		"
		:body="
			props.forceChinese
				? t(
						'shared-instances.ban-confirm-description',
						'此操作将禁止该{subject}创建或管理共享实例，并隔离其所有共享实例；其他成员将无法启动这些实例。',
						{ subject: props.subject === 'owner' ? '所有者' : '用户' },
					)
				: `This prevents the ${props.subject} from creating or managing shared instances. All of their shared instances will be quarantined, and members won't be able to launch them.`
		"
		:stay-label="props.forceChinese ? t('shared-instances.cancel', '取消') : 'Cancel'"
		:leave-label="
			props.forceChinese
				? t('shared-instances.ban-subject', '封禁{subject}', {
						subject: props.subject === 'owner' ? '所有者' : '用户',
					})
				: `Ban ${props.subject}`
		"
		admonition-type="critical"
	/>
</template>
