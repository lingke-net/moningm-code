import { defineMessage, useVIntl } from '@modrinth/ui'

export function useAdminChinese() {
	const { formatMessage } = useVIntl()

	return (id: string, defaultMessage: string, values?: Record<string, unknown>) =>
		formatMessage(defineMessage({ id: `admin.zh.${id}`, defaultMessage }), values)
}
