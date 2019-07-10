import React from "react";

const RowDisplay = (props) => (
    
    <div className="row-display">
        {props.data.map((dataPoint, key) => (
            <MicroCard 
                key={key}
                name={dataPoint.name}
                description={dataPoint.description}
                link={dataPoint.link}
                thumbnail={dataPoint.thumbnail}
            />
        ))}
    </div>

)

const MicroCard = (props) => (
    <div className="micro-card">
        <div className="thumbnail">

        </div>
        <p className="name">{props.name}</p>
        <p className="description">{props.description}</p>
        <p className="link">{props.link}</p>
    </div>
)

export default RowDisplay;