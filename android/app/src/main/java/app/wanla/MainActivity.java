package app.wanla;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareInPlugin.class); // รับคลิป/รูป/ข้อความที่แชร์มาจากแอปอื่น
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
