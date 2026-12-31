package io.github.josephd93.friendshiptree;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Recognise only explicit card purchase alerts, not arbitrary bank messages. */
final class MonzoPurchaseParser {
    private static final Pattern PURCHASE=Pattern.compile("^(?:(?:you (?:spent|paid)|you've spent)\\s+)?(£|GBP\\s+)([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(\\.\\d{2})?\\s+(?:spent\\s+)?at\\s+([^\\r\\n]{1,100})$",Pattern.CASE_INSENSITIVE);
    private static final Pattern REJECT=Pattern.compile("\\b(declined|failed|reversed|refund|refunded|pending|transfer|transferred|verification|passcode|password|cashback|balance|sort code|account number|card ending|payment link|direct debit|received)\\b|\\b\\d{4,}\\b|[•*]{2,}|@|https?://",Pattern.CASE_INSENSITIVE);
    static final class Purchase {
        final String merchant; final long pence;
        Purchase(String merchant,long pence){this.merchant=merchant;this.pence=pence;}
    }
    private static String normal(String value){return value==null?"":value.trim().replace('\u00a0',' ');}
    static Purchase parse(String title,String body){
        String t=normal(title),b=normal(body);
        if(REJECT.matcher(t+" "+b).find())return null;
        for(String s:new String[]{t,b,t+" "+b}){
            Matcher m=PURCHASE.matcher(s.trim());if(!m.matches())continue;
            try{
                long amount=new BigDecimal(m.group(2).replace(",","")+(m.group(3)==null?"":m.group(3))).movePointRight(2).longValueExact();
                String merchant=m.group(4).trim();
                if(amount<=0||amount>10000000L||merchant.isEmpty()||REJECT.matcher(merchant).find())continue;
                return new Purchase(merchant,amount);
            }catch(Exception ignored){}
        }
        return null;
    }
}
