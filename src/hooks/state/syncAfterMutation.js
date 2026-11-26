import { IS_LOCAL_SANDBOX } from '../../config/sandboxConfig';

export function syncLocalChangesInBackground() {
  if (IS_LOCAL_SANDBOX || !navigator.onLine) return;

  import('../../services/cloudSyncService')
    .then(({ cloudSyncService }) =>
      cloudSyncService.getUserId().then((userId) => {
        if (userId) {
          cloudSyncService.syncAfterMutation(userId).catch(() => {});
        }
      }),
    )
    .catch(() => {});
}
