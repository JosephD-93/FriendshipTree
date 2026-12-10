export const DIAGNOSTIC_TESTS={send:"Send inside app",reply:"Reply from notification",receive:"Receive a message (control)"};
export function diagnosticInterpretation(s){
 if(!s?.app)return "No test started.";
 if(s.running)return "Test running. Return after your test action, then stop and review.";
 if(s.interrupted)return "Notification listener disconnected. Repeat the test with access connected.";
 if(!s.posts)return "No notification posts or updates observed during this test. This does not establish whether a message was sent.";
 if(s.selfMatches||s.replyHistory)return "Potential outgoing metadata observed. Repeated or old notification data can also produce these signals; not proof of a new sent message.";
 if(s.noSender)return "Structured message with missing sender observed. It may be self-authored or simply incomplete metadata.";
 return "Notifications were observed, but no candidate outgoing signal was found.";
}
