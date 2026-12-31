package io.github.josephd93.friendshiptree;
import org.junit.Test;
import static org.junit.Assert.*;
public class MonzoPurchaseParserTest {
 @Test public void explicitPurchaseOnly(){
  MonzoPurchaseParser.Purchase p=MonzoPurchaseParser.parse("You spent £2.45 at Grab",null);
  assertNotNull(p);assertEquals(245L,p.pence);assertEquals("Grab",p.merchant);
  assertEquals(1200L,MonzoPurchaseParser.parse("Monzo","£12.00 spent at Cafe").pence);
 }
 @Test public void rejectUnverifiedAndSensitiveMessages(){
  assertNull(MonzoPurchaseParser.parse("Payment declined","£2.45 at Grab"));
  assertNull(MonzoPurchaseParser.parse("Transfer received","£2.45 at Grab"));
  assertNull(MonzoPurchaseParser.parse("£2.45 at card ending 1234",""));
  assertNull(MonzoPurchaseParser.parse("£2.45 at Grab","Pending"));
  assertNull(MonzoPurchaseParser.parse("Your balance","£2.45"));
 }
}
