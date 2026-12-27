package com.omarkassim.prismread;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

public class CaptureProvider extends ContentProvider {
  public boolean onCreate(){return true;}
  private File file(Uri uri) throws FileNotFoundException {
    String name=uri.getLastPathSegment();
    if(name==null || !name.matches("[a-f0-9-]+\\.jpg")) throw new FileNotFoundException();
    return new File(getContext().getCacheDir(),name);
  }
  public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
    int flags=mode.contains("w") ? ParcelFileDescriptor.MODE_READ_WRITE|ParcelFileDescriptor.MODE_CREATE|ParcelFileDescriptor.MODE_TRUNCATE : ParcelFileDescriptor.MODE_READ_ONLY;
    return ParcelFileDescriptor.open(file(uri),flags);
  }
  public String getType(Uri uri){return "image/jpeg";}
  public Cursor query(Uri uri,String[] projection,String selection,String[] args,String sort){
    String[] cols=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;
    MatrixCursor c=new MatrixCursor(cols);
    try {File f=file(uri);Object[] row=new Object[cols.length];for(int i=0;i<cols.length;i++){
      if(OpenableColumns.DISPLAY_NAME.equals(cols[i]))row[i]=f.getName();
      else if(OpenableColumns.SIZE.equals(cols[i]))row[i]=f.length();
    }c.addRow(row);}catch(Exception ignored){}return c;
  }
  public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
  public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
  public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
}
