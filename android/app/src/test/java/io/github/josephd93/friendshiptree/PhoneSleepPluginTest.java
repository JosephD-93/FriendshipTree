package io.github.josephd93.friendshiptree;

import org.junit.Test;
import static org.junit.Assert.*;

public class PhoneSleepPluginTest {
    @Test public void acceptsEpochMillisecondsAsLongOrDouble() {
        long from=1796493600000L, to=from+18*60*60*1000L;
        assertEquals(Long.valueOf(from),PhoneSleepPlugin.timestampMillis(from));
        assertEquals(Long.valueOf(to),PhoneSleepPlugin.timestampMillis((double)to));
        assertEquals(18*60*60*1000L,PhoneSleepPlugin.timestampMillis(to)-PhoneSleepPlugin.timestampMillis(from));
    }

    @Test public void rejectsMissingOrInvalidTimestamps() {
        for(Object value:new Object[]{null,"1796493600000",Double.NaN,Double.POSITIVE_INFINITY,-1L,1.5d,Long.MAX_VALUE})
            assertNull(PhoneSleepPlugin.timestampMillis(value));
    }
}
