package io.github.josephd93.friendshiptree;
import android.content.Context;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.location.Location;
import org.json.*;
/** Device-local, bounded pending sample queue. Acknowledged only after JS storage commits. */
final class LocationPointQueue extends SQLiteOpenHelper {
 LocationPointQueue(Context c){super(c,"ft_location_points.db",null,1);}
 @Override public void onCreate(SQLiteDatabase db){db.execSQL("CREATE TABLE points (t INTEGER PRIMARY KEY, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL NOT NULL)");}
 @Override public void onUpgrade(SQLiteDatabase db,int oldVersion,int newVersion){}
 void add(Location fix){
  SQLiteDatabase db=getWritableDatabase();ContentValues row=new ContentValues();row.put("t",fix.getTime());row.put("lat",fix.getLatitude());row.put("lng",fix.getLongitude());row.put("accuracy",fix.getAccuracy());
  db.insertWithOnConflict("points",null,row,SQLiteDatabase.CONFLICT_IGNORE);
  db.delete("points","t < ?",new String[]{Long.toString(System.currentTimeMillis()-30L*86400000)});
 }
 JSONArray pending() throws JSONException {
  JSONArray out=new JSONArray();try(Cursor c=getReadableDatabase().query("points",new String[]{"t","lat","lng","accuracy"},null,null,null,null,"t ASC","2000")){while(c.moveToNext())out.put(new JSONObject().put("t",c.getLong(0)).put("lat",c.getDouble(1)).put("lng",c.getDouble(2)).put("accuracy",c.getDouble(3)));}return out;
 }
 void acknowledge(long through){getWritableDatabase().delete("points","t <= ?",new String[]{Long.toString(through)});}
 void clear(){getWritableDatabase().delete("points",null,null);}
}
