const { NOTIFICATION_WEBHOOK_URL } = process.env;

class NotificationPublisher {
  async publish(eventPayload, retryCount = 0) {
    if (!NOTIFICATION_WEBHOOK_URL) {
      console.log('Skipping notification publish, NOTIFICATION_WEBHOOK_URL is not set', eventPayload);
      return;
    }

    const maxRetries = 3;
    const backoffTimes = [1000, 2000, 4000];

    try {
      // Use native fetch
      const response = await fetch(NOTIFICATION_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Service': 'exam-service'
        },
        body: JSON.stringify(eventPayload),
        signal: AbortSignal.timeout(5000)
      });

      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
      }
      
      console.log(`Successfully published event: ${eventPayload.event}`);
    } catch (error) {
      console.error(`Error publishing event ${eventPayload.event}: ${error.message}`);
      
      if (retryCount < maxRetries) {
        const delay = backoffTimes[retryCount];
        console.log(`Retrying event ${eventPayload.event} in ${delay}ms...`);
        setTimeout(() => {
          this.publish(eventPayload, retryCount + 1);
        }, delay);
      } else {
        console.error(`Max retries reached for event ${eventPayload.event}. Dropping event.`);
      }
    }
  }
}

module.exports = new NotificationPublisher();
